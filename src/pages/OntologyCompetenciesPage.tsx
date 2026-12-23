import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { Alert, App, Button, Card, Space, Table, Tag, Typography } from "antd";
import type { TableProps } from "antd";
import {
  ArrowLeftOutlined,
  CopyOutlined,
  DeleteOutlined,
  PlusOutlined,
} from "@ant-design/icons";
import { getErrorMessage } from "../api/client";
import CompetenceCopyModal from "../components/CompetenceCopyModal";
import CompetenceFormModal from "../components/CompetenceFormModal";
import InlineTextEditor from "../components/InlineTextEditor";
import type { CompetenceNode } from "../types/api";
import { useDispatch, useSelector } from "react-redux";
import type { AppDispatch, RootState } from "../redux/store";
import {
  copyCompetencesThunk,
  createCompetenceThunk,
  deleteCompetenceThunk,
  fetchCompetences,
  setExpandedKeys,
  updateCompetenceThunk,
} from "../redux/competenciesSlice";

interface EditingCell {
  competenceId: string;
  field: "code" | "description";
}

function displayLabel(node: CompetenceNode): string {
  return node.code || node.label || node.name;
}

function OntologyCompetenciesView({ id }: { id: string }) {
  const navigate = useNavigate();
  const dispatch = useDispatch<AppDispatch>();
  const { message, modal } = App.useApp();
  const { ontology, tree, expandedKeys, loading, error, mutationLoading } = useSelector(
    (state: RootState) => state.competencies,
  );
  const [editingCell, setEditingCell] = useState<EditingCell | null>(null);
  const [savingCell, setSavingCell] = useState<string | null>(null);
  const [formModal, setFormModal] = useState<{
    mode: "root" | "child";
    parent?: CompetenceNode;
  } | null>(null);
  const [copyModalOpen, setCopyModalOpen] = useState(false);

  useEffect(() => {
    void dispatch(fetchCompetences(id));
  }, [dispatch, id]);

  const saveField = async (
    node: CompetenceNode,
    field: "code" | "description",
    value: string,
  ) => {
    const cellKey = `${node.id}:${field}`;
    setSavingCell(cellKey);
    try {
      await dispatch(
        updateCompetenceThunk({
          ontologyId: id,
          competenceId: node.id,
          data: { [field]: value },
        }),
      ).unwrap();
      setEditingCell(null);
      message.success("Компетенция изменена");
    } catch (err) {
      message.error(getErrorMessage(err));
    } finally {
      setSavingCell(null);
    }
  };

  const handleFormSubmit = async (payload: { code: string; description: string }) => {
    if (!formModal) {
      return;
    }
    try {
      const data =
        formModal.mode === "child" && formModal.parent
          ? { ...payload, parent_id: formModal.parent.id }
          : payload;
      await dispatch(createCompetenceThunk({ ontologyId: id, data })).unwrap();
      setFormModal(null);
      message.success("Компетенция создана");
    } catch (err) {
      message.error(getErrorMessage(err));
    }
  };

  const handleCopySubmit = async (sourceOntologyId: string, competenceIds: string[]) => {
    try {
      const result = await dispatch(
        copyCompetencesThunk({ ontologyId: id, sourceOntologyId, competenceIds }),
      ).unwrap();
      setCopyModalOpen(false);
      message.success(`Скопировано компетенций: ${result.copied_count}`);
    } catch (err) {
      message.error(getErrorMessage(err));
    }
  };

  const confirmDelete = (node: CompetenceNode) => {    const hasChildren = Boolean(node.children && node.children.length > 0);
    modal.confirm({
      title: "Удалить компетенцию?",
      content: hasChildren
        ? `Удалить компетенцию «${displayLabel(node)}»? Дочерние компетенции будут подняты на уровень выше.`
        : `Удалить компетенцию «${displayLabel(node)}»?`,
      okText: "Удалить",
      cancelText: "Отмена",
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await dispatch(
            deleteCompetenceThunk({ ontologyId: id, competenceId: node.id }),
          ).unwrap();
          message.success("Компетенция удалена");
        } catch (err) {
          message.error(getErrorMessage(err));
        }
      },
    });
  };

  const columns: TableProps<CompetenceNode>["columns"] = [
    {
      title: "Код компетенции",
      key: "code",
      className: "competence-code-cell",
      render: (_, node) => {
        const isEditing =
          editingCell?.competenceId === node.id && editingCell.field === "code";
        return (
          <InlineTextEditor
            value={displayLabel(node)}
            editValue={node.code}
            editing={isEditing}
            disabled={false}
            saving={savingCell === `${node.id}:code`}
            onStart={() => setEditingCell({ competenceId: node.id, field: "code" })}
            onCancel={() => setEditingCell(null)}
            onSave={(value) => saveField(node, "code", value)}
          />
        );
      },
    },
    {
      title: "Описание",
      key: "description",
      className: "competence-description-cell",
      render: (_, node) => {
        const isEditing =
          editingCell?.competenceId === node.id && editingCell.field === "description";
        return (
          <InlineTextEditor
            value={node.description || "—"}
            editValue={node.description}
            editing={isEditing}
            disabled={false}
            saving={savingCell === `${node.id}:description`}
            onStart={() => setEditingCell({ competenceId: node.id, field: "description" })}
            onCancel={() => setEditingCell(null)}
            onSave={(value) => saveField(node, "description", value)}
          />
        );
      },
    },
    {
      title: "Действия",
      key: "actions",
      width: 220,
      render: (_, node) => (
        <Space>
          <Button
            size="small"
            icon={<PlusOutlined />}
            onClick={() => setFormModal({ mode: "child", parent: node })}
          >
            Создать дочернюю
          </Button>
          <Button
            size="small"
            danger
            icon={<DeleteOutlined />}
            onClick={() => confirmDelete(node)}
          >
            Удалить
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <div className="page-container">
      <Space style={{ marginBottom: 16 }}>
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate("/")}>
          Назад
        </Button>
      </Space>

      <Space
        style={{ width: "100%", justifyContent: "space-between", marginBottom: 16 }}
        align="center"
        wrap
      >
        <div>
          <Typography.Title level={3} style={{ margin: 0 }}>
            {ontology?.label || ontology?.name || "Модель целевых компетенций"}
          </Typography.Title>
          {ontology?.description ? (
            <Typography.Paragraph type="secondary" style={{ marginBottom: 0 }}>
              {ontology.description}
            </Typography.Paragraph>
          ) : null}
        </div>
        <Space>
          {ontology?.user_id !== null && ontology?.user_id !== undefined ? (
            <Tag color="gold">Личная онтология</Tag>
          ) : null}
          <Button icon={<CopyOutlined />} onClick={() => setCopyModalOpen(true)}>
            Скопировать из онтологии
          </Button>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => setFormModal({ mode: "root" })}
          >
            Добавить компетенцию
          </Button>
        </Space>
      </Space>

      {error ? (
        <Alert type="error" showIcon message={error} style={{ marginBottom: 16 }} />
      ) : null}

      <Card>
        <Table<CompetenceNode>
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={tree}
          pagination={false}
          locale={{ emptyText: "Компетенций нет" }}
          expandable={{
            expandedRowKeys: expandedKeys,
            onExpandedRowsChange: (keys) => dispatch(setExpandedKeys(keys.map(String))),
          }}
        />
      </Card>

      <CompetenceFormModal
        open={Boolean(formModal)}
        mode={formModal?.mode ?? "root"}
        parentLabel={formModal?.parent ? displayLabel(formModal.parent) : undefined}
        loading={mutationLoading}
        onCancel={() => setFormModal(null)}
        onSubmit={handleFormSubmit}
      />

      {copyModalOpen ? (
        <CompetenceCopyModal
          open
          ontologyId={id}
          targetTree={tree}
          loading={mutationLoading}
          onCancel={() => setCopyModalOpen(false)}
          onSubmit={handleCopySubmit}
        />
      ) : null}
    </div>
  );
}

export default function OntologyCompetenciesPage() {
  const { id } = useParams<{ id: string }>();
  if (!id) {
    return null;
  }
  return <OntologyCompetenciesView key={id} id={id} />;
}
