"""Private local admin helper. Credentials enter over stdin, never argv or MCP."""
import json
import sys

import mcp_server


def main():
    try:
        request = json.load(sys.stdin)
        kind = request.get("kind", "")
        brand = request.get("brand_id", "")
        status = mcp_server.integration_credential_status(kind, brand)
        if ("error" in status or status.get("storage_identity") != request.get("storage_identity")
                or status.get("source") == "environment"):
            result = {"error": "Core and admin storage differ, or the credential is managed by the environment"}
        elif request.get("action") == "save":
            result = mcp_server.save_integration_credential(kind, request.get("value"), brand)
        elif request.get("action") == "delete":
            result = mcp_server.delete_integration_credential(kind, brand)
        else:
            result = {"error": "Unknown action"}
    except Exception:
        result = {"error": "Unable to update local integration credentials"}
    print(json.dumps(result))


if __name__ == "__main__":
    main()
