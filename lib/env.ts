type PublicEnvironmentKey =
  | "NEXT_PUBLIC_SUPABASE_URL"
  | "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY";

function readEnvironmentValue(key: PublicEnvironmentKey) {
  const value = process.env[key];

  if (!value) {
    throw new Error(`A variável de ambiente ${key} não foi configurada.`);
  }

  return value;
}

export function getSupabasePublicEnvironment() {
  return {
    url: readEnvironmentValue("NEXT_PUBLIC_SUPABASE_URL"),
    publishableKey: readEnvironmentValue("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"),
  };
}
