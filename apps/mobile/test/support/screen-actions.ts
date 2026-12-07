import { fireEvent, screen } from 'expo-router/testing-library';

export async function typeInto(label: string, text: string): Promise<void> {
  await fireEvent.changeText(await screen.findByLabelText(fieldLabel(label)), text);
}

function fieldLabel(label: string): RegExp {
  return new RegExp(`^${RegExp.escape(label)}(, .+)?$`);
}

export async function press(name: string): Promise<void> {
  await fireEvent.press(await screen.findByRole('button', { name }));
}
