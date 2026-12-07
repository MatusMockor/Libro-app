export type Unsubscribe = () => void;

export interface ReadableValue<T> {
  get(): T;
  subscribe(listener: () => void): Unsubscribe;
}

export class ObservableValue<T> implements ReadableValue<T> {
  private value: T;
  private readonly listeners = new Set<() => void>();

  constructor(initial: T) {
    this.value = initial;
  }

  get(): T {
    return this.value;
  }

  set(next: T): void {
    if (Object.is(next, this.value)) {
      return;
    }

    this.value = next;
    for (const listener of [...this.listeners]) {
      listener();
    }
  }

  subscribe(listener: () => void): Unsubscribe {
    this.listeners.add(listener);

    return () => {
      this.listeners.delete(listener);
    };
  }
}
