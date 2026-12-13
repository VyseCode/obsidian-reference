export type DomainEvent = {
  type: string;
  entity: string;
  entityId: string;
  vaultId?: string;
  actorId?: string;
  occurredAt: string;
  clientMutationId?: string;
};

/** Realtime seam: currently a logged no-op; later fans out to SSE/WebSocket. */
export function publish(event: Omit<DomainEvent, "occurredAt"> & { occurredAt?: string }): void {
  const full: DomainEvent = { ...event, occurredAt: event.occurredAt ?? new Date().toISOString() };
  if (process.env.NODE_ENV !== "production") {
    console.debug("[event]", full.type, full.entity, full.entityId);
  }
}
