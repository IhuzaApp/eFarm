import "server-only";

export type HasuraRole = "public" | "buyer" | "seller" | "vet" | "platform_admin";

export interface Actor {
  role: HasuraRole;
  userId?: string;
}

export class HasuraError extends Error {
  constructor(message: string, readonly code?: string) {
    super(message);
    this.name = "HasuraError";
  }
}

const config = () => {
  const endpoint = process.env.HASURA_GRAPHQL_ENDPOINT;
  const secret = process.env.HASURA_GRAPHQL_ADMIN_SECRET;
  if (!endpoint || !secret) throw new HasuraError("Hasura is not configured on the server.");
  return { endpoint, secret };
};

interface GraphQLResponse<T> {
  data?: T;
  errors?: { message: string; extensions?: { code?: string } }[];
}

const send = async <T>(headers: Record<string, string>, query: string, variables?: Record<string, unknown>): Promise<T> => {
  const { endpoint, secret } = config();
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "content-type": "application/json", "x-hasura-admin-secret": secret, ...headers },
    body: JSON.stringify({ query, variables }),
    cache: "no-store",
  });
  if (!response.ok) throw new HasuraError(`The data service answered ${response.status}.`);
  const json = (await response.json()) as GraphQLResponse<T>;
  if (json.errors?.length) throw new HasuraError(json.errors[0].message, json.errors[0].extensions?.code);
  return json.data as T;
};

export const asRole = <T>(actor: Actor, query: string, variables?: Record<string, unknown>): Promise<T> =>
  send<T>(
    { "x-hasura-role": actor.role, ...(actor.userId ? { "x-hasura-user-id": actor.userId } : {}) },
    query,
    variables,
  );

export const asBackend = <T>(query: string, variables?: Record<string, unknown>): Promise<T> => send<T>({}, query, variables);

export const publicActor: Actor = { role: "public" };
