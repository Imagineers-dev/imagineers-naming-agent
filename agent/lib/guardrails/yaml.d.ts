// eve embeds a "?raw" import as the file's UTF-8 text.
declare module "*.yaml?raw" {
  const text: string;
  export default text;
}
