import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import ChatComposer from './ChatComposer.jsx';

function setup() {
  const onSend = vi.fn();
  const onTyping = vi.fn();
  render(<ChatComposer onSend={onSend} onTyping={onTyping} name="Diana" />);

  return {
    onSend,
    onTyping,
    user: userEvent.setup(),
    input: screen.getByLabelText('Message Diana'),
    send: screen.getByRole('button', { name: 'Send message' }),
  };
}

function mockTouchScreen() {
  vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({
    matches: query === '(pointer: coarse)',
    media: query,
    onchange: null,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    dispatchEvent: () => false,
  }));
}

describe('ChatComposer', () => {
  it('sends the trimmed message with Enter and clears the field', async () => {
    const { user, input, onSend } = setup();

    await user.type(input, '  Hi Diana  {Enter}');

    expect(onSend).toHaveBeenCalledWith('Hi Diana');
    expect(input).toHaveValue('');
  });

  it('adds a new line with Shift + Enter instead of sending', async () => {
    const { user, input, onSend } = setup();

    await user.type(input, 'Line 1{Shift>}{Enter}{/Shift}Line 2');

    expect(onSend).not.toHaveBeenCalled();
    expect(input).toHaveValue('Line 1\nLine 2');
  });

  it('does not send an empty message', async () => {
    const { user, input, send, onSend } = setup();

    expect(send).toBeDisabled();
    await user.type(input, '   {Enter}');

    expect(onSend).not.toHaveBeenCalled();
  });

  it('counts characters near the limit and blocks messages that are too long', async () => {
    const { user, input, send } = setup();

    await user.click(input);
    await user.paste('a'.repeat(2001));

    expect(screen.getByText('2001/2000')).toBeInTheDocument();
    expect(send).toBeDisabled();
    expect(input).toHaveAttribute('aria-invalid', 'true');
  });

  it('reports typing only for real text', async () => {
    const { user, input, onTyping } = setup();

    await user.type(input, '  ');
    expect(onTyping).not.toHaveBeenCalled();

    await user.type(input, 'H');
    expect(onTyping).toHaveBeenCalled();
  });

  it('on touch screens, Enter adds a new line and the button sends', async () => {
    mockTouchScreen();
    const { user, input, send, onSend } = setup();

    await user.type(input, 'Hi{Enter}');
    expect(onSend).not.toHaveBeenCalled();
    expect(input).toHaveValue('Hi\n');

    await user.click(send);
    expect(onSend).toHaveBeenCalledWith('Hi');
  });
});