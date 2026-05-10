import {
  Client,
  type IFrame,
  type IMessage,
  type StompSubscription,
} from '@stomp/stompjs';

const WEBSOCKET_URL = process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:8080/ws';

type MessageHandler<T = unknown> = (payload: T) => void;

class StompClient {
  private client: Client | null = null;
  private subscriptions: Map<string, StompSubscription> = new Map();
  private isConnected = false;

  connect(token: string): Promise<void> {
    return new Promise((resolve, reject) => {
      this.client = new Client({
        brokerURL: WEBSOCKET_URL,
        connectHeaders: {
          Authorization: `Bearer ${token}`,
        },
        heartbeatIncoming: 10000,
        heartbeatOutgoing: 10000,
        reconnectDelay: 5000,
        onConnect: () => {
          this.isConnected = true;
          resolve();
        },
        onStompError: (frame: IFrame) => {
          reject(new Error(frame.headers['message']));
        },
        onWebSocketClose: () => {
          this.isConnected = false;
        },
      });

      this.client.activate();
    });
  }

  disconnect(): void {
    this.subscriptions.forEach((subscription) => subscription.unsubscribe());
    this.subscriptions.clear();
    this.client?.deactivate();
    this.isConnected = false;
  }

  subscribe<T>(
    destination: string,
    handler: MessageHandler<T>,
  ): StompSubscription | null {
    if (!this.client || !this.isConnected) return null;

    const subscription = this.client.subscribe(
      destination,
      (message: IMessage) => {
        try {
          const parsedMessage = JSON.parse(message.body);
          handler(parsedMessage.payload ?? parsedMessage);
        } catch {
          handler(message.body as T);
        }
      },
    );

    this.subscriptions.set(destination, subscription);
    return subscription;
  }

  unsubscribe(destination: string): void {
    const subscription = this.subscriptions.get(destination);
    if (subscription) {
      subscription.unsubscribe();
      this.subscriptions.delete(destination);
    }
  }

  connected(): boolean {
    return this.isConnected;
  }
}

export const websocketClient = new StompClient();
