import { useState } from "react";
import { Input, Space, Spin } from "antd";
import { CheckOutlined, CloseOutlined } from "@ant-design/icons";

interface InputProps {
  initialValue: string;
  saving: boolean;
  onCancel: () => void;
  onSave: (value: string) => Promise<void>;
}

function InlineInput({ initialValue, saving, onCancel, onSave }: InputProps) {
  const [draft, setDraft] = useState(initialValue);
  const trimmed = draft.trim();

  const confirm = async () => {
    if (!trimmed || saving) {
      return;
    }
    await onSave(trimmed);
  };

  return (
    <Input
      size="small"
      value={draft}
      autoFocus
      disabled={saving}
      onChange={(event) => setDraft(event.target.value)}
      onPressEnter={() => void confirm()}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          onCancel();
        }
      }}
      suffix={
        saving ? (
          <Spin size="small" />
        ) : (
          <Space size={4}>
            <CheckOutlined
              role="button"
              aria-label="Подтвердить"
              style={{
                cursor: trimmed ? "pointer" : "not-allowed",
                color: trimmed ? "#52c41a" : "#bfbfbf",
              }}
              onClick={() => void confirm()}
            />
            <CloseOutlined
              role="button"
              aria-label="Отменить"
              style={{ cursor: "pointer", color: "#ff4d4f" }}
              onClick={onCancel}
            />
          </Space>
        )
      }
    />
  );
}

interface Props {
  value: string;
  editValue?: string;
  editing: boolean;
  disabled: boolean;
  saving: boolean;
  onStart: () => void;
  onCancel: () => void;
  onSave: (value: string) => Promise<void>;
}

export default function InlineTextEditor({
  value,
  editValue,
  editing,
  disabled,
  saving,
  onStart,
  onCancel,
  onSave,
}: Props) {
  if (!editing) {
    return (
      <span
        className={disabled ? "inline-editable-text" : "inline-editable-text editable"}
        onDoubleClick={() => {
          if (!disabled) {
            onStart();
          }
        }}
        title={disabled ? undefined : "Двойной клик для редактирования"}
      >
        {value}
      </span>
    );
  }

  return (
    <InlineInput
      initialValue={editValue ?? value}
      saving={saving}
      onCancel={onCancel}
      onSave={onSave}
    />
  );
}
