import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NUMBER_LOCALE } from '../../data/number-locale';
import { FilledNumberField } from './filled-number-field';

@Component({
  imports: [FilledNumberField],
  template: `<app-filled-number-field
    label="Soglia"
    [isDecimal]="decimal()"
    [isCurrency]="currency()"
    [maxDecimals]="maxDecimals()"
    [isSigned]="signed()"
    [pathIcon]="['/assets/images/euro.svg']"
    [error]="error()"
    [(value)]="threshold"
  />`,
})
class FilledNumberFieldHost {
  readonly threshold = signal<number | null>(3);
  readonly decimal = signal(false);
  readonly currency = signal(false);
  readonly maxDecimals = signal<number | undefined>(undefined);
  readonly signed = signal(false);
  readonly error = signal<string | null>(null);
}

describe('FilledNumberField', () => {
  const setup = async (decimal = false, currency = false, signed = false) => {
    const fixture = TestBed.createComponent(FilledNumberFieldHost);
    fixture.componentInstance.decimal.set(decimal);
    fixture.componentInstance.currency.set(currency);
    fixture.componentInstance.signed.set(signed);
    await fixture.whenStable();
    const input: HTMLInputElement = fixture.nativeElement.querySelector('input');
    const type = async (text: string) => {
      input.value = text;
      input.dispatchEvent(new Event('input'));
      await fixture.whenStable();
    };
    return {
      fixture,
      host: fixture.componentInstance,
      element: fixture.nativeElement as HTMLElement,
      input,
      type,
    };
  };

  it('should give back the typed number, and null when the field is empty', async () => {
    const { host, type } = await setup();

    await type('12');
    expect(host.threshold()).toBe(12);

    await type('');
    expect(host.threshold()).toBeNull();
  });

  it('should keep only the digits: no letters, exponent, signs or separators', async () => {
    const { host, input, type } = await setup();

    await type('1e5-+a,.2');
    expect(input.value).toBe('152');
    expect(host.threshold()).toBe(152);

    await type('e');
    expect(input.value).toBe('');
    expect(host.threshold()).toBeNull();
  });

  it('should drop the zeros before the number, keeping a lone zero', async () => {
    const { host, input, type } = await setup();

    await type('0005');
    expect(input.value).toBe('5');
    expect(host.threshold()).toBe(5);

    await type('000');
    expect(input.value).toBe('0');
    expect(host.threshold()).toBe(0);
  });

  it('should accept one separator, comma or dot, with decimal', async () => {
    const { host, input, type } = await setup(true);

    expect(input.getAttribute('inputmode')).toBe('decimal');
    await type('3,');
    expect(input.value).toBe('3,');
    expect(host.threshold()).toBe(3);

    await type('3,505,1');
    expect(input.value).toBe('3,5051');
    expect(host.threshold()).toBe(3.5051);

    await type('0.25');
    expect(host.threshold()).toBe(0.25);

    await type('00,5');
    expect(input.value).toBe('0,5');
    expect(host.threshold()).toBe(0.5);
  });

  it('should keep at most 2 decimal digits of an amount', async () => {
    const { host, input, type } = await setup(true, true);

    await type('12,345');
    expect(input.value).toBe('12,34');
    expect(host.threshold()).toBe(12.34);
  });

  it('should keep at most the decimals asked for', async () => {
    const { fixture, host, type } = await setup(true);

    await type('0,0015');
    expect(host.threshold()).toBe(0.0015);
    host.maxDecimals.set(2);
    await fixture.whenStable();
    await type('33,339');
    expect(host.threshold()).toBe(33.33);
  });

  it('should accept a minus only at the start, with signed', async () => {
    const { host, input, type } = await setup(false, false, true);

    expect(input.getAttribute('inputmode')).toBeNull();
    expect(input.getAttribute('dir')).toBe('ltr');
    await type('-');
    expect(input.value).toBe('-');
    expect(host.threshold()).toBeNull();

    await type('-0045-');
    expect(input.value).toBe('-45');
    expect(host.threshold()).toBe(-45);

    await type('4-5');
    expect(input.value).toBe('45');
    expect(host.threshold()).toBe(45);
  });

  it('should write a number given from outside', async () => {
    const { fixture, host, input } = await setup(true);

    host.threshold.set(7.5);
    await fixture.whenStable();
    expect(input.value).toBe('7.5');

    host.threshold.set(null);
    await fixture.whenStable();
    expect(input.value).toBe('');
  });

  it('should write a number given from outside as its language does, keeping what is typed', async () => {
    TestBed.configureTestingModule({
      providers: [{ provide: NUMBER_LOCALE, useValue: signal('it-IT') }],
    });
    const { fixture, host, input, type } = await setup(true);

    host.threshold.set(1234.5);
    await fixture.whenStable();
    expect(input.value).toBe('1234,5');

    await type('7.25');
    expect(input.value).toBe('7.25');
    expect(host.threshold()).toBe(7.25);
  });
});
