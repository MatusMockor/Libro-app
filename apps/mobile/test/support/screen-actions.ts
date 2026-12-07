import { fireEvent, screen } from 'expo-router/testing-library';

export async function typeInto(label: string, text: string): Promise<void> {
  await fireEvent.changeText(await screen.findByLabelText(label), text);
}

export async function press(name: string): Promise<void> {
  await fireEvent.press(await screen.findByRole('button', { name }));
}
