export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

export interface EnvStatus {
  supabaseConfigured: boolean;
  supabaseServiceConfigured: boolean;
  geminiConfigured: boolean;
  geminiModel: string;
}

export function getPublicSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? '';
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? '';
  return {
    url,
    anonKey,
    configured:
      url.length > 0 &&
      anonKey.length > 0 &&
      !url.includes('your-project-ref') &&
      !anonKey.includes('your-supabase'),
  };
}

export function getServerEnvStatus(): EnvStatus {
  const pub = getPublicSupabaseConfig();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? '';
  const geminiKey = process.env.GEMINI_API_KEY?.trim() ?? '';
  const geminiModel = getGeminiModel();

  return {
    supabaseConfigured: pub.configured,
    supabaseServiceConfigured:
      serviceKey.length > 0 && !serviceKey.includes('your-supabase'),
    geminiConfigured:
      geminiKey.length > 0 && !geminiKey.includes('your-google-gemini'),
    geminiModel,
  };
}

export function getGeminiApiKey(): string | null {
  const key = process.env.GEMINI_API_KEY?.trim() ?? '';
  if (!key || key.includes('your-google-gemini')) return null;
  return key;
}

export function getGeminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
}
