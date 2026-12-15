export function DeleteConfirm({ message, onYes, onNo }: { message: string; onYes: () => void; onNo: () => void }) {
  return (
    <div className="confirm-pop" role="dialog" aria-label="Delete this clip and play">
      <p>{message}</p>
      <button className="btn btn-danger btn-block" type="button" onClick={onYes}>Delete</button>
      <button className="btn btn-ghost btn-block" type="button" onClick={onNo}>Keep it</button>
    </div>
  );
}
