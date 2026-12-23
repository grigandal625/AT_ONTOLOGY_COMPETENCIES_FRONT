import { useEffect, useState } from "react";
import { Alert, Empty, Modal, Select, Space, Spin, Tag, Tree, Typography } from "antd";
import type { TreeDataNode, TreeProps } from "antd";
import { getErrorMessage } from "../api/client";
import { getCompetences } from "../api/competencies";
import { getOntologies, getOntologyModels } from "../api/ontologies";
import type { CompetenceNode, Ontology } from "../types/api";

interface Props {
  open: boolean;
  ontologyId: string;
  targetTree: CompetenceNode[];
  loading: boolean;
  onCancel: () => void;
  onSubmit: (sourceOntologyId: string, competenceIds: string[]) => Promise<void>;
}

type NodeStatus = "ok" | "exists" | "duplicate" | "empty";

function collectExistingCodes(nodes: CompetenceNode[], target: Set<string>): void {
  for (const node of nodes) {
    const key = (node.code || "").trim().toLowerCase();
    if (key) {
      target.add(key);
    }
    if (node.children && node.children.length > 0) {
      collectExistingCodes(node.children, target);
    }
  }
}

function buildTreeData(
  nodes: CompetenceNode[],
  statusById: Record<string, NodeStatus>,
): TreeDataNode[] {
  return nodes.map((node) => {
    const status = statusById[node.id] ?? "ok";
    const disabled = status !== "ok";
    const codeLabel = node.code || node.label || node.name || "без кода";
    return {
      key: node.id,
      disabled,
      title: (
        <Space size={6} wrap>
          <span>{codeLabel}</span>
          {node.description ? (
            <Typography.Text type="secondary">{node.description}</Typography.Text>
          ) : null}
          {status === "exists" ? <Tag color="red">код уже есть</Tag> : null}
          {status === "duplicate" ? <Tag color="orange">повтор в источнике</Tag> : null}
          {status === "empty" ? <Tag>нет кода</Tag> : null}
        </Space>
      ),
      children:
        node.children && node.children.length > 0
          ? buildTreeData(node.children, statusById)
          : undefined,
    };
  });
}

export default function CompetenceCopyModal({
  open,
  ontologyId,
  targetTree,
  loading,
  onCancel,
  onSubmit,
}: Props) {
  const [sources, setSources] = useState<Ontology[]>([]);
  const [loadingSources, setLoadingSources] = useState(true);
  const [selectedSourceId, setSelectedSourceId] = useState<string | undefined>();
  const [sourceTree, setSourceTree] = useState<CompetenceNode[]>([]);
  const [sourceLoading, setSourceLoading] = useState(false);
  const [statusById, setStatusById] = useState<Record<string, NodeStatus>>({});
  const [checkedKeys, setCheckedKeys] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    let active = true;
    const load = async () => {
      try {
        const models = await getOntologyModels(true);
        const lists = await getOntologies(models.map((model) => model.name));
        if (!active) {
          return;
        }
        const seen = new Set<string>();
        const options: Ontology[] = [];
        for (const item of [...lists.public, ...lists.personal]) {
          if (item.id === ontologyId || seen.has(item.id)) {
            continue;
          }
          seen.add(item.id);
          options.push(item);
        }
        setSources(options);
      } catch (err) {
        if (active) {
          setError(getErrorMessage(err));
        }
      } finally {
        if (active) {
          setLoadingSources(false);
        }
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [open, ontologyId]);

  const handleSelectSource = async (sourceId: string) => {
    setSelectedSourceId(sourceId);
    setSourceTree([]);
    setStatusById({});
    setCheckedKeys([]);
    setError(null);
    setSourceLoading(true);
    try {
      const response = await getCompetences(sourceId);
      const existingCodes = new Set<string>();
      collectExistingCodes(targetTree, existingCodes);
      const seen = new Set(existingCodes);
      const status: Record<string, NodeStatus> = {};
      const enabled: string[] = [];
      const mark = (nodes: CompetenceNode[]) => {
        for (const node of nodes) {
          const key = (node.code || "").trim().toLowerCase();
          if (!key) {
            status[node.id] = "empty";
          } else if (seen.has(key)) {
            status[node.id] = existingCodes.has(key) ? "exists" : "duplicate";
          } else {
            seen.add(key);
            status[node.id] = "ok";
            enabled.push(node.id);
          }
          if (node.children && node.children.length > 0) {
            mark(node.children);
          }
        }
      };
      mark(response.tree);
      setSourceTree(response.tree);
      setStatusById(status);
      setCheckedKeys(enabled);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSourceLoading(false);
    }
  };

  const handleCheck: TreeProps["onCheck"] = (keys) => {
    const rawKeys = Array.isArray(keys) ? keys : keys.checked;
    const allowed = rawKeys.map(String).filter((key) => statusById[key] === "ok");
    setCheckedKeys(allowed);
  };

  const handleOk = async () => {
    if (!selectedSourceId) {
      setError("Выберите онтологию-источник");
      return;
    }
    if (checkedKeys.length === 0) {
      setError("Выберите хотя бы одну компетенцию для копирования");
      return;
    }
    setError(null);
    try {
      await onSubmit(selectedSourceId, checkedKeys);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const treeData = buildTreeData(sourceTree, statusById);

  return (
    <Modal
      open={open}
      title="Скопировать компетенции из онтологии"
      okText="Скопировать"
      cancelText="Отмена"
      width={760}
      confirmLoading={loading}
      okButtonProps={{ disabled: !selectedSourceId || checkedKeys.length === 0 }}
      onOk={() => void handleOk()}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Space direction="vertical" style={{ width: "100%" }} size="middle">
        {error ? <Alert type="error" showIcon message={error} /> : null}
        <Space direction="vertical" style={{ width: "100%" }} size={4}>
          <Typography.Text strong>Онтология-источник</Typography.Text>
          <Select
            style={{ width: "100%" }}
            loading={loadingSources}
            showSearch
            optionFilterProp="label"
            placeholder={
              loadingSources ? "Загрузка онтологий..." : "Выберите доступную онтологию"
            }
            notFoundContent={
              loadingSources ? (
                <Space style={{ width: "100%", justifyContent: "center", padding: 8 }}>
                  <Spin size="small" />
                </Space>
              ) : (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description="Нет доступных онтологий"
                />
              )
            }
            value={selectedSourceId}
            onChange={(value: string) => void handleSelectSource(value)}
            options={sources.map((source) => ({
              value: source.id,
              label: `${source.label || source.name} (${source.name})${
                source.user_id !== null ? " — личная" : ""
              }`,
            }))}
          />
        </Space>

        {sourceLoading ? (
          <Space style={{ width: "100%", justifyContent: "center", padding: 24 }}>
            <Spin />
          </Space>
        ) : null}

        {!sourceLoading && selectedSourceId && sourceTree.length === 0 ? (
          <Empty description="В онтологии-источнике нет компетенций" />
        ) : null}

        {!sourceLoading && sourceTree.length > 0 ? (
          <Space direction="vertical" style={{ width: "100%" }} size={8}>
            <Typography.Text type="secondary">
              Отметьте компетенции для копирования. Коды, уже существующие в целевой
              онтологии, заблокированы. Недостающие родительские компетенции будут
              скопированы, а существующие вершины переиспользованы.
            </Typography.Text>
            <Tree
              key={selectedSourceId ?? "none"}
              checkable
              checkStrictly
              blockNode
              showLine
              defaultExpandAll
              treeData={treeData}
              checkedKeys={checkedKeys}
              onCheck={handleCheck}
            />
          </Space>
        ) : null}
      </Space>
    </Modal>
  );
}
