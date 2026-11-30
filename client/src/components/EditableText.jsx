import { useState } from "react";

function PencilIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zm17.71-10.21a1 1 0 000-1.41l-2.34-2.34a1 1 0 00-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z" />
    </svg>
  );
}

// Displays text with a pencil button (when editable) that swaps it for an
// input/textarea with Cancel and Save buttons. `onSave` receives the draft and
// should throw an Error to show a message.
function EditableText({
  value,
  fallback,
  label,
  canEdit,
  onSave,
  multiline = false,
  maxLength,
  className = "",
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const startEditing = () => {
    setDraft(value || "");
    setError("");
    setEditing(true);
  };

  const cancelEditing = () => {
    setEditing(false);
    setError("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      await onSave(draft);
      setEditing(false);
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  };

  if (editing) {
    const inputProps = {
      "aria-label": label,
      value: draft,
      onChange: (event) => setDraft(event.target.value),
      onKeyDown: (event) => {
        if (event.key === "Escape") cancelEditing();
      },
      maxLength,
      autoFocus: true,
    };

    return (
      <form className="editable-form" onSubmit={handleSubmit}>
        {multiline ? <textarea rows={4} {...inputProps} /> : <input type="text" {...inputProps} />}
        {error && <p className="editable-error" role="alert">{error}</p>}
        <div className="editable-actions">
          <button type="button" className="editable-cancel" onClick={cancelEditing} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="editable-save" disabled={saving}>
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className={`editable-field${canEdit ? " is-editable" : ""}`}>
      <p className={className}>{value || fallback}</p>
      {canEdit && (
        <button type="button" className="editable-edit" onClick={startEditing} aria-label={`Edit ${label.toLowerCase()}`}>
          <PencilIcon />
        </button>
      )}
    </div>
  );
}

export default EditableText;
