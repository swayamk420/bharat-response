import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

/**
 * Prompts for a secret on stdin without echoing characters to the terminal.
 */
function promptHidden(promptText) {
  return new Promise((resolve, reject) => {
    if (!process.stdin.isTTY) {
      let data = "";
      process.stdin.setEncoding("utf8");
      process.stdin.on("data", (chunk) => {
        data += chunk;
      });
      process.stdin.on("end", () => {
        resolve(data.replace(/\r?\n$/, ""));
      });
      process.stdin.on("error", reject);
      return;
    }

    process.stdout.write(promptText);
    const stdin = process.stdin;
    const wasRaw = Boolean(stdin.isRaw);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");

    let value = "";
    const cleanup = () => {
      stdin.removeListener("data", onData);
      stdin.setRawMode(wasRaw);
      stdin.pause();
    };

    const onData = (ch) => {
      for (const char of ch) {
        if (char === "\r" || char === "\n") {
          cleanup();
          process.stdout.write("\n");
          resolve(value);
          return;
        }
        if (char === "\u0003") {
          cleanup();
          process.stdout.write("\n");
          reject(new Error("Cancelled by user."));
          return;
        }
        if (char === "\u0008" || char === "\u007f") {
          if (value.length > 0) {
            value = value.slice(0, -1);
          }
          continue;
        }
        value += char;
      }
    };

    stdin.on("data", onData);
  });
}

/**
 * Admin-only operator provisioning script.
 * Usage: node scripts/provision-operator.mjs <email> [operator|admin]
 * Reads NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY from .env.local.
 * Prompts interactively for password without echoing or exposing it in CLI args.
 */
async function main() {
  const args = process.argv.slice(2);
  if (args.length < 1 || args.length > 2) {
    console.error(
      "Usage: node scripts/provision-operator.mjs <email> [operator|admin]\n(Do not pass the password as a command-line argument; you will be prompted securely.)"
    );
    process.exit(1);
  }

  const [emailArg, roleArg] = args;
  const email = emailArg?.trim();
  const role = roleArg === "admin" ? "admin" : "operator";

  if (!email || !email.includes("@")) {
    console.error("A valid operator email address is required.");
    process.exit(1);
  }

  if (roleArg && roleArg !== "admin" && roleArg !== "operator") {
    console.error("Invalid role. Allowed roles: operator, admin.");
    process.exit(1);
  }

  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) {
    console.error(".env.local not found.");
    process.exit(1);
  }

  const envContent = fs.readFileSync(envPath, "utf8");
  const get = (k) => {
    const m = envContent.match(new RegExp(`^${k}=(.+)$`, "m"));
    return m ? m[1].trim().replace(/^["']|["']$/g, "") : "";
  };

  const url = get("NEXT_PUBLIC_SUPABASE_URL");
  const secretKey = get("SUPABASE_SECRET_KEY");
  if (!url || !secretKey) {
    console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY in .env.local.");
    process.exit(1);
  }

  const password = await promptHidden(`Enter password for ${email} (min 8 chars, hidden): `);
  if (!password || password.length < 8) {
    console.error("Password must be at least 8 characters.");
    process.exit(1);
  }

  if (process.stdin.isTTY) {
    const confirm = await promptHidden("Confirm password (hidden): ");
    if (password !== confirm) {
      console.error("Passwords do not match.");
      process.exit(1);
    }
  }

  const sb = createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });

  const { data: created, error: createErr } = await sb.auth.admin.createUser({
    email,
    password,
    email_confirm: true
  });

  let userId = created?.user?.id;
  if (createErr) {
    // If user already exists, look up by email
    const { data: listData, error: listErr } = await sb.auth.admin.listUsers();
    if (listErr) {
      console.error("Failed to create or list user:", createErr.message);
      process.exit(1);
    }
    const existing = listData.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
    if (!existing) {
      console.error("Failed to create user:", createErr.message);
      process.exit(1);
    }
    userId = existing.id;
  }

  const { error: roleErr } = await sb.from("operator_roles").upsert(
    {
      user_id: userId,
      email,
      role,
      is_active: true
    },
    { onConflict: "user_id" }
  );

  if (roleErr) {
    console.error("Failed to assign operator role:", roleErr.message);
    process.exit(1);
  }

  console.log(`Provisioned active ${role} account for ${email} (user_id: ${userId}).`);
}

main().catch((err) => {
  console.error("Provisioning error:", err.message);
  process.exit(1);
});
