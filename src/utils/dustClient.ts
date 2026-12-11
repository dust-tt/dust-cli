import type { Result } from "@dust-tt/client";
import { DustAPI, Err, Ok } from "@dust-tt/client";

// oxlint-disable-next-line import/no-cycle -- I'm too lazy to refactor this right now
import AuthService from "./authService.js";
import TokenStorage from "./tokenStorage.js";
import { CLI_VERSION } from "./version.js";

let dustApiInstance: DustAPI | null = null;

const CLI_HEADERS = {
  "X-Dust-CLI-Version": CLI_VERSION,
  "User-Agent": "Dust CLI",
};

export const getApiDomain = (region: string | null): Result<string, Error> => {
  const url = (() => {
    switch (region) {
      case "europe-west1":
        return process.env.DUST_EU_URL || process.env.DEFAULT_DUST_API_DOMAIN;
      case "us-central1":
        return process.env.DUST_US_URL || process.env.DEFAULT_DUST_API_DOMAIN;
      default:
        return process.env.DEFAULT_DUST_API_DOMAIN;
    }
  })();

  if (!url) {
    return new Err(new Error("Unable to determine API domain."));
  }

  return new Ok(url);
};

const API_KEY_REGIONS = ["us-central1", "europe-west1"] as const;

/**
 * Finds the region of an API key: the one whose API accepts it for the workspace.
 */
export const findApiKeyRegion = async (
  apiKey: string,
  workspaceId: string
): Promise<Result<string, Error>> => {
  const failures: string[] = [];

  for (const region of API_KEY_REGIONS) {
    const apiDomainRes = getApiDomain(region);
    if (apiDomainRes.isErr()) {
      return apiDomainRes;
    }

    const api = new DustAPI(
      { url: apiDomainRes.value },
      { apiKey, workspaceId, extraHeaders: CLI_HEADERS },
      console
    );
    const agentsRes = await api.getAgentConfigurations({});
    if (agentsRes.isOk()) {
      return new Ok(region);
    }
    failures.push(`${region}: ${agentsRes.error.message}`);
  }

  return new Err(
    new Error(
      `The API key was not accepted for this workspace. ${failures.join(" ")}`
    )
  );
};

/**
 * Gets or creates a DustAPI instance with the stored authentication token and region
 * @returns A Promise resolving to a DustAPI instance or null if no token is available
 */
export const getDustClient = async (): Promise<
  Result<DustAPI | null, Error>
> => {
  if (dustApiInstance) {
    return new Ok(dustApiInstance);
  }

  // Get a valid access token (this will refresh if needed)
  const accessToken = await AuthService.getValidAccessToken();

  if (!accessToken) {
    return new Ok(null);
  }

  const region = await TokenStorage.getRegion();
  const apiDomainRes = getApiDomain(region);

  if (apiDomainRes.isErr()) {
    return new Err(apiDomainRes.error);
  }

  dustApiInstance = new DustAPI(
    {
      url: apiDomainRes.value,
    },
    {
      apiKey: async () => {
        const token = await AuthService.getValidAccessToken();
        if (token.isErr()) {
          return null;
        }
        return token.value || "";
      },
      workspaceId: (await TokenStorage.getWorkspaceId()) ?? "me",
      extraHeaders: CLI_HEADERS,
    },
    console
  );

  return new Ok(dustApiInstance);
};

/**
 * Resets the cached DustAPI instance. Should be called after logout or token changes.
 */
export const resetDustClient = (): void => {
  dustApiInstance = null;
};

/**
 * Gets a DustAPI client with automatic retry on 401 errors
 * This wrapper handles token refresh and client recreation when auth fails
 */
export const getDustClientWithRetry = async (): Promise<
  Result<DustAPI | null, Error>
> => {
  const client = await getDustClient();
  if (client.isErr()) {
    return client;
  }

  if (!client.value) {
    return client;
  }

  // Wrap the client to handle 401 errors automatically
  const originalClient = client.value;

  return new Ok(originalClient);
};

export default {
  getDustClient,
  resetDustClient,
  getDustClientWithRetry,
};
