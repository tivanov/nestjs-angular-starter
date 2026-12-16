export class StringUtils {
  static randomString(length: number) {
    let result = '';
    const characters =
      'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    const charactersLength = characters.length;
    let counter = 0;

    while (counter < length) {
      result += characters.charAt(Math.floor(Math.random() * charactersLength));
      counter += 1;
    }

    return result;
  }

  static toHex(str: string) {
    return StringUtils.uint8ArrayToHex(new TextEncoder().encode(str));
  }

  static toTitleCase(str: string | null) {
    return (
      str
        ?.toLowerCase()
        .split(' ')
        .map((word: string) => {
          return word.charAt(0).toUpperCase() + word.slice(1);
        })
        .join(' ') ?? ''
    );
  }

  static uint8ArrayToHex(uint8Array: Uint8Array): string {
    return Array.from(uint8Array, (byte) =>
      byte.toString(16).padStart(2, '0'),
    ).join('');
  }

  static fromHex(hex: string): string {
    const bytes: number[] = [];
    for (let i = 0; i < hex.length; i += 2) {
      const code = parseInt(hex.slice(i, i + 2), 16);
      if (!isNaN(code)) {
        bytes.push(code);
      }
    }

    return new TextDecoder().decode(new Uint8Array(bytes));
  }

  static encodeUrl(url: string): string {
    return encodeURIComponent(url);
  }

  static kebabToTitleCase(value: string, joinChar: string = ' '): string {
    if (!value) {
      return '';
    }

    return value
      .replaceAll('-', ' ')
      .split(' ')
      .map((w) => w[0].toUpperCase() + w.substring(1).toLowerCase())
      .join(joinChar || ' ');
  }

  static camelToTitleCase(value: string): string {
    return value
      .replace(/([A-Z])/g, ' $1')
      .replace(/^./, (str) => str.toUpperCase());
  }
}
