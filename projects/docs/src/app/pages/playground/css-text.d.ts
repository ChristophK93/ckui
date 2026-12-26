/* Stylesheets imported as text with `with { loader: 'text' }`. */
declare module '*.css' {
  const source: string;
  export default source;
}
