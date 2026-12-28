// The qrcode package ships no types; this is the one call the partner screens use.
declare module "qrcode" {
  export function toString(text: string, options?: { type?: "svg" | "utf8"; margin?: number; errorCorrectionLevel?: "L" | "M" | "Q" | "H"; color?: { dark?: string; light?: string } }): Promise<string>;
}
