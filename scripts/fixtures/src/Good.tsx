export function Good() {
  return (
    <form>
      <label htmlFor="e">Email</label>
      <input id="e" type="email" name="email" autoComplete="email" />
      <button type="button" onClick={() => go()}>Open</button>
      <a href="/docs">Read the setup guide</a>
    </form>
  );
}
