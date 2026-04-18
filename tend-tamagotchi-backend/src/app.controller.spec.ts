import { AppController } from './app.controller';

describe('AppController', () => {
  it('returns the health payload', () => {
    const controller = new AppController();
    const response = controller.getHealth();

    expect(response.status).toBe('ok');
    expect(new Date(response.timestamp).toString()).not.toBe('Invalid Date');
  });
});
