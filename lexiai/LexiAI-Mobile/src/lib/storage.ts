import AsyncStorage from "@react-native-async-storage/async-storage";
import { ChatThread } from "../types/chat";

const THREADS_KEY = "lexiai.threads.v1";
const ACTIVE_THREAD_KEY = "lexiai.activeThreadId.v1";
const SERVER_URL_KEY = "lexiai.serverUrl.v1";

export async function loadThreads(): Promise<ChatThread[]> {
  try {
    const raw = await AsyncStorage.getItem(THREADS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveThreads(threads: ChatThread[]): Promise<void> {
  try {
    await AsyncStorage.setItem(THREADS_KEY, JSON.stringify(threads.slice(0, 40)));
  } catch {
    // Ignore storage quota errors
  }
}

export async function loadActiveThreadId(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(ACTIVE_THREAD_KEY);
  } catch {
    return null;
  }
}

export async function saveActiveThreadId(id: string | null): Promise<void> {
  try {
    if (id) {
      await AsyncStorage.setItem(ACTIVE_THREAD_KEY, id);
    } else {
      await AsyncStorage.removeItem(ACTIVE_THREAD_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export async function loadServerUrl(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(SERVER_URL_KEY);
  } catch {
    return null;
  }
}

export async function saveServerUrl(url: string | null): Promise<void> {
  try {
    if (url && url.trim()) {
      await AsyncStorage.setItem(SERVER_URL_KEY, url.trim().replace(/\/+$/, ""));
    } else {
      await AsyncStorage.removeItem(SERVER_URL_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}
