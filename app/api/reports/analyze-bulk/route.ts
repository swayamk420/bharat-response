import { NextRequest } from "next/server";
import { requireOperatorApi } from "../../../../lib/auth/operatorAuth";
import { processBulkReportsRequest } from "../../../../lib/reports/bulkProcessor";

export async function POST(request: NextRequest) {
  const auth = await requireOperatorApi(request);
  if (!auth.ok) return auth.response;

  return processBulkReportsRequest(request, {
    requireOperator: async () => auth
  });
}
