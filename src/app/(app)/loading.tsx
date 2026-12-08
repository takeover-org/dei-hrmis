// Shown while a page loads: grey shapes in the final layout, never a spinner.
export default function Loading() {
  return (
    <main className="shell-main" aria-busy="true" aria-label="Loading">
      <div className="only-phone"><div className="flag"><i /><i /><i /></div><header className="band flat"><div className="skel" style={{ width: "60%", height: 34 }} /><div className="skel" style={{ width: "40%", height: 18, marginTop: 10 }} /></header></div>
      <div className="wrap"><div className="content under stack" style={{ maxWidth: 720 }}>
        <div className="only-desk"><div className="skel" style={{ width: 320, height: 36, marginBottom: 20 }} /></div>
        <div className="card card-pad gap12"><div className="skel" style={{ width: "50%", height: 22 }} /><div className="skel" style={{ height: 52 }} /></div>
        <div className="card card-pad gap12"><div className="skel" style={{ width: "40%", height: 22 }} /><div className="skel" style={{ height: 64 }} /><div className="skel" style={{ height: 64 }} /></div>
      </div></div>
    </main>
  );
}
