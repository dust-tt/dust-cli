import type { DustAPI, MeResponseType } from "@dust-tt/client";
import { Ok } from "@dust-tt/client";

export function isApiKey(token: string | null): boolean {
  return token?.startsWith("sk-") ?? false;
}

// An API key has no user, and `me()` rejects it: this stands in for the user.
function getApiKeyUser(): MeResponseType["user"] {
  return {
    sId: "api-user",
    id: 0,
    createdAt: Date.now(),
    provider: "google",
    username: "api-user",
    email: "api-user@workspace",
    firstName: "API",
    lastName: "User",
    fullName: "API User",
    image: null,
    workspaces: [],
  };
}

// The signed-in user, or the stand-in when signed in with an API key.
export async function getMe(dustClient: DustAPI) {
  const apiKey = await dustClient.getApiKey();
  if (isApiKey(apiKey)) {
    return new Ok(getApiKeyUser());
  }
  return dustClient.me();
}

// The API only accepts the CLI origins from a signed-in user, not from an API key.
export async function getMessageOrigin(
  dustClient: DustAPI,
  cliOrigin: "cli" | "cli_programmatic"
) {
  const apiKey = await dustClient.getApiKey();
  return isApiKey(apiKey) ? "api" : cliOrigin;
}
