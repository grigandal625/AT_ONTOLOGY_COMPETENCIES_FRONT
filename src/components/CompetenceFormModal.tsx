import { useEffect } from "react";
import { Form, Input, Modal, Typography } from "antd";

interface Props {
  open: boolean;
  mode: "root" | "child";
  parentLabel?: string;
  loading: boolean;
  onCancel: () => void;
  onSubmit: (payload: { code: string; description: string }) => Promise<void>;
}

interface FormValues {
  code: string;
  description: string;
}

export default function CompetenceFormModal({
  open,
  mode,
  parentLabel,
  loading,
  onCancel,
  onSubmit,
}: Props) {
  const [form] = Form.useForm<FormValues>();

  useEffect(() => {
    if (open) {
      form.resetFields();
    }
  }, [open, form]);

  const handleOk = async () => {
    try {
      const values = await form.validateFields();
      await onSubmit({
        code: values.code.trim(),
        description: values.description.trim(),
      });
    } catch (err) {
      if (err && typeof err === "object" && "errorFields" in err) {
        return;
      }
    }
  };

  return (
    <Modal
      open={open}
      title={mode === "child" ? "Добавить дочернюю компетенцию" : "Добавить компетенцию"}
      okText="Добавить"
      cancelText="Отмена"
      confirmLoading={loading}
      onOk={() => void handleOk()}
      onCancel={onCancel}
      destroyOnHidden
    >
      {mode === "child" && parentLabel ? (
        <Typography.Paragraph type="secondary">
          Родительская компетенция: {parentLabel}
        </Typography.Paragraph>
      ) : null}
      <Form<FormValues> form={form} layout="vertical" preserve={false}>
        <Form.Item
          name="code"
          label="Код компетенции"
          rules={[
            { required: true, message: "Введите код компетенции" },
            { whitespace: true, message: "Код компетенции не должен быть пустым" },
          ]}
        >
          <Input placeholder="Например, ПК-2" autoFocus />
        </Form.Item>
        <Form.Item
          name="description"
          label="Описание"
          rules={[
            { required: true, message: "Введите описание компетенции" },
            { whitespace: true, message: "Описание не должно быть пустым" },
          ]}
        >
          <Input.TextArea rows={4} placeholder="Описание компетенции" />
        </Form.Item>
      </Form>
    </Modal>
  );
}
