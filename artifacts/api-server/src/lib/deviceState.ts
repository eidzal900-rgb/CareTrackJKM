export type DeviceState = {
  buzzer: boolean;
  ack: boolean;
  updatedAt: string;
};

let state: DeviceState = {
  buzzer: false,
  ack: false,
  updatedAt: new Date().toISOString(),
};

export function getDeviceState(): DeviceState {
  return state;
}

export function setDeviceState(next: { buzzer: boolean; ack: boolean }): DeviceState {
  state = { buzzer: next.buzzer, ack: next.ack, updatedAt: new Date().toISOString() };
  return state;
}

export function ringBuzzer(): DeviceState {
  state = { buzzer: true, ack: false, updatedAt: new Date().toISOString() };
  return state;
}

export function ackBuzzer(): DeviceState {
  state = { buzzer: false, ack: true, updatedAt: new Date().toISOString() };
  return state;
}

export function resetBuzzer(): DeviceState {
  state = { buzzer: false, ack: false, updatedAt: new Date().toISOString() };
  return state;
}
