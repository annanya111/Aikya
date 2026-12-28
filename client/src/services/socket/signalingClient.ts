import { io, type Socket } from 'socket.io-client';
import type { ClientToServerEvents, ServerToClientEvents } from '@aikya/shared';
import { CLIENT_CONFIG } from '../../lib/config';

export type SignalingSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export function createSignalingSocket(accessToken?: string | null): SignalingSocket {
  const options = {
    transports: ['websocket', 'polling'],
    autoConnect: false,
    reconnection: true,
    reconnectionAttempts: 8,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 15000,
    randomizationFactor: 0.5, // Jitter to avoid simultaneous reconnect spikes
    ...(accessToken ? { auth: { accessToken } } : {}),
  };
  return CLIENT_CONFIG.socketUrl ? io(CLIENT_CONFIG.socketUrl, options) : io(options);
}
