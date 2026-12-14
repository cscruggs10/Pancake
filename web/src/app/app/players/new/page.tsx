import PlayerForm from "@/components/PlayerForm";

export default function NewPlayerPage() {
  return (
    <main className="page">
      <h1>New player</h1>
      <p className="sub">Jersey and color are the defaults. You can change them for each game.</p>
      <PlayerForm />
    </main>
  );
}
