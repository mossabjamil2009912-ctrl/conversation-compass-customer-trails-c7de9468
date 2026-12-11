export type { GeneratedModelsBySurface } from "@lovable.dev/ai-gateway";

declare namespace ModelContract_6b3d63b910b1123d {
export type paths = Record<string, never>;
export type webhooks = Record<string, never>;
export interface components {
    schemas: {
        
        AudioResponse: Blob;
        GatewayErrorResponse: {
            error: {
                code?: string | null;
                message: string;
                metadata?: {
                    provider_name?: unknown;
                    raw?: unknown;
                };
                param?: unknown;
                type?: string;
            };
            usage?: {
                [key: string]: unknown;
            };
        };
        Native_MultiSpeakerVoiceConfig: {
            speakerVoiceConfigs?: components["schemas"]["Native_SpeakerVoiceConfig"][] | null;
        };
        Native_Part: {
            speechMetadata?: components["schemas"]["Native_SpeechMetadata"] | null;
            text: string | null;
        };
        Native_PrebuiltVoiceConfig: {
            
            voiceName?: "Kore" | "Puck" | "Sulafat" | "Achernar" | "Achird" | "Algenib" | "Algieba" | "Alnilam" | "Aoede" | "Autonoe" | "Callirrhoe" | "Charon" | "Despina" | "Enceladus" | "Erinome" | "Fenrir" | "Gacrux" | "Iapetus" | "Laomedeia" | "Leda" | "Orus" | "Pulcherrima" | "Rasalgethi" | "Sadachbia" | "Sadaltager" | "Schedar" | "Umbriel" | "Vindemiatrix" | "Zephyr" | "Zubenelgenubi" | null;
        };
        Native_SpeakerVoiceConfig: {
            speaker?: string | null;
            voiceConfig?: components["schemas"]["Native_VoiceConfig"] | null;
        };
        Native_SpeechConfig: {
            languageCode?: string | null;
            multiSpeakerVoiceConfig?: components["schemas"]["Native_MultiSpeakerVoiceConfig"] | null;
            voiceConfig?: components["schemas"]["Native_VoiceConfig"] | null;
        };
        Native_SpeechMetadata: {
            speaker?: string | null;
            style?: string | null;
        };
        Native_VoiceConfig: {
            prebuiltVoiceConfig?: components["schemas"]["Native_PrebuiltVoiceConfig"] | null;
            
            voice?: string | null;
        };
        NativeContent: {
            parts: components["schemas"]["Native_Part"][];
            
            role: "user" | "model";
        };
        NativeGenerationConfig: {
            maxOutputTokens?: number | null;
            responseModalities?: "AUDIO"[];
            speechConfig?: components["schemas"]["Native_SpeechConfig"] | null;
        };
        SpeechEvent: {
            audio: string;
            
            type: "speech.audio.delta";
        } | {
            
            type: "speech.audio.done";
            usage?: {
                input_tokens: number;
                output_tokens: number;
            };
        } | components["schemas"]["GatewayErrorResponse"];
        SpeechRequest: {
            contents: components["schemas"]["NativeContent"][];
            generationConfig?: components["schemas"]["NativeGenerationConfig"];
            
            model: "google/gemini-3.8-flash-tts";
            stream_format?: ("audio" | "sse") | null;
            user?: string;
        };
    };
    responses: never;
    parameters: never;
    requestBodies: never;
    headers: never;
    pathItems: never;
}
export type $defs = Record<string, never>;
export type operations = Record<string, never>;

}
declare module "@lovable.dev/ai-gateway" {
  interface GeneratedModelsBySurface {
    "chat-completions": "google/gemini-2.5-flash-image" | "google/gemini-3-flash-preview" | "google/gemini-3-pro-image" | "google/gemini-3.1-flash-image" | "google/gemini-3.1-flash-lite" | "google/gemini-3.1-pro-preview" | "google/gemini-3.5-flash" | "google/gemini-3.7-flash" | "google/gemini-3.8-flash" | "openai/chat-latest" | "openai/gpt-5.2" | "openai/gpt-5.4" | "openai/gpt-5.4-mini" | "openai/gpt-5.4-nano" | "openai/gpt-5.5" | "openai/gpt-5.6-luna" | "openai/gpt-5.6-sol" | "openai/gpt-5.6-terra" | "openai/gpt-6-astra";
    "responses": "openai/chat-latest" | "openai/gpt-5.2" | "openai/gpt-5.4" | "openai/gpt-5.4-mini" | "openai/gpt-5.4-nano" | "openai/gpt-5.4-pro" | "openai/gpt-5.5" | "openai/gpt-5.5-pro" | "openai/gpt-5.6-luna" | "openai/gpt-5.6-sol" | "openai/gpt-5.6-terra" | "openai/gpt-6-astra";
    "messages": never;
    "interactions": never;
    "image-generation": "google/gemini-2.5-flash-image" | "google/gemini-3-pro-image" | "google/gemini-3.1-flash-image" | "google/gemini-3.1-flash-lite-image" | "google/gemini-nano-banana-3" | "openai/gpt-image-2";
    "image-edit": "openai/gpt-image-2";
    "embeddings": "google/gemini-embedding-001" | "google/gemini-embedding-2" | "openai/text-embedding-3-large" | "openai/text-embedding-3-small";
    "speech": "google/gemini-2.5-flash-lite-preview-tts" | "google/gemini-2.5-flash-tts" | "google/gemini-2.5-pro-tts" | "google/gemini-3.1-flash-tts-preview" | "google/gemini-3.8-flash-tts" | "openai/gpt-4o-mini-tts";
    "transcription": "google/gemini-3.5-transcribe" | "openai/gpt-4o-mini-transcribe" | "openai/gpt-4o-transcribe";
    "music": never;
    "videos": "google/gemini-omni-1.1-flash" | "google/veo-3.1" | "google/veo-3.1-fast" | "google/veo-3.1-lite";
    "systemone": never;
    "live": never;
  }
  interface ModelDeprecations {
    "google/gemini-2.5-flash-image": { replacedBy: "google/gemini-3-pro-image" };
    "google/gemini-2.5-flash-lite-preview-tts": { replacedBy: "google/gemini-2.5-flash-tts" };
    "google/gemini-3.1-flash-image": Record<string, never>;
    "google/gemini-3.5-flash": { replacedBy: "google/gemini-3.8-flash" };
    "google/gemini-3.7-flash": { replacedBy: "google/gemini-3.8-flash" };
    "openai/gpt-4o-mini-transcribe": Record<string, never>;
    "openai/gpt-4o-mini-tts": Record<string, never>;
    "openai/gpt-4o-transcribe": Record<string, never>;
    "openai/gpt-5.2": { replacedBy: "openai/gpt-5.6-sol" };
    "openai/gpt-5.4-nano": { replacedBy: "openai/gpt-6-luna" };
    "openai/gpt-5.4-pro": { replacedBy: "openai/gpt-5.5-pro" };
  }
  interface ModelRetirements {
    "anthropic/claude-haiku-4-5": { replacedBy: "anthropic/claude-haiku-5-5" };
    "anthropic/claude-haiku-4-5-20251001": { replacedBy: "anthropic/claude-haiku-5-5" };
    "google/gemini-2.5-flash": { replacedBy: "google/gemini-3.8-flash" };
    "google/gemini-2.5-flash-image-preview": { replacedBy: "google/gemini-2.5-flash-image" };
    "google/gemini-2.5-flash-lite": { replacedBy: "google/gemini-3.1-flash-lite" };
    "google/gemini-2.5-pro": { replacedBy: "google/gemini-3.8-flash" };
    "google/gemini-3-pro-image-preview": { replacedBy: "google/gemini-3-pro-image" };
    "google/gemini-3-pro-preview": { replacedBy: "google/gemini-3.1-pro-preview" };
    "google/gemini-3.1-flash-image-preview": { replacedBy: "google/gemini-3.1-flash-image" };
    "google/gemini-3.1-flash-lite-preview": { replacedBy: "google/gemini-3.1-flash-lite" };
    "google/gemini-3.6-flash": { replacedBy: "google/gemini-3.8-flash" };
    "google/gemini-embedding-2-preview": { replacedBy: "google/gemini-embedding-2" };
    "openai/gpt-5": { replacedBy: "openai/gpt-6-sol" };
    "openai/gpt-5-mini": { replacedBy: "openai/gpt-6-luna" };
    "openai/gpt-5-nano": { replacedBy: "openai/gpt-6-luna" };
    "openai/gpt-image-1-mini": { replacedBy: "openai/gpt-image-2.5-flare" };
  }
  interface SpeechFieldsByModel {
    "google/gemini-3.8-flash-tts": ModelContract_6b3d63b910b1123d.components["schemas"]["SpeechRequest"];
  }
  interface SpeechResponseByModel {
    "google/gemini-3.8-flash-tts": ModelContract_6b3d63b910b1123d.components["schemas"]["AudioResponse"];
  }
  interface SpeechEventByModel {
    "google/gemini-3.8-flash-tts": ModelContract_6b3d63b910b1123d.components["schemas"]["SpeechEvent"];
  }
}
