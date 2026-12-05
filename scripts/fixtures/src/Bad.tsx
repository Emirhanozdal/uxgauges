export function Bad() {
  return (
    <form>
      <input type="text" name="email" placeholder="Email" />
      <div onClick={() => go()}>Open</div>
      <a href="/pricing" target="_blank">Pricing</a>
      <a href="/docs">click here</a>
      <button tabIndex={3}>Save</button>
      <video src="intro.mp4" autoPlay />
    </form>
  );
}
