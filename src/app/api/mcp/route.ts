import { createMcpHandler } from "mcp-handler";
import { withUsageTracking } from "@/lib/mcp/instrument";
import { MCP_INSTRUCTIONS, registerContractesTools } from "@/lib/mcp/server";

// Remote MCP endpoint: https://www.contractes.cat/api/mcp (Streamable HTTP,
// stateless, no auth: the data is public). Under /api so the firewall's
// AI-agent bypass and geo/ASN exemptions already apply.
const handler = createMcpHandler(withUsageTracking(registerContractesTools), {
  serverInfo: { name: "contractes-cat", version: "1.0.0" },
  instructions: MCP_INSTRUCTIONS,
  // The tool list only changes with a deploy, so there is nothing to notify.
  // The SDK advertises listChanged by default, and clients then open a
  // `subscriptions/listen` stream that sits idle until the function times out:
  // that was ~2,000 billed 60 s invocations a day (Dec 2026). With it off, the
  // SDK acknowledges and closes such a stream at once.
  capabilities: { tools: { listChanged: false } },
});

export const maxDuration = 60;

export { handler as GET, handler as POST, handler as DELETE };
