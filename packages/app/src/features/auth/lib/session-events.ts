type Listener = () => void;

let listeners: Listener[] = [];

export function onSessionExpired(listener: Listener): () => void {
  listeners.push(listener);
  return () => {
    listeners = listeners.filter((l) => l !== listener);
  };
}

export function notifySessionExpired(): void {
  for (const listener of listeners) listener();
}
