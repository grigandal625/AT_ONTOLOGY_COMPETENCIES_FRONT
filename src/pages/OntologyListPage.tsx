import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import {
  Alert,
  Button,
  Card,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
  Tooltip,
  Typography,
} from "antd";
import type { TableProps } from "antd";
import { CloseOutlined, FilterOutlined, SettingOutlined } from "@ant-design/icons";
import { getAuthToken } from "../api/client";
import type { Ontology } from "../types/api";
import { useDispatch, useSelector } from "react-redux";
import type { AppDispatch, RootState } from "../redux/store";
import {
  fetchModels,
  fetchOntologies,
  setSelectedModelNames,
} from "../redux/ontologiesSlice";

type OntologyTab = "public" | "personal";

export default function OntologyListPage() {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const {
    models,
    publicOntologies,
    personalOntologies,
    selectedModelNames,
    loading,
    error,
  } = useSelector((state: RootState) => state.ontologies);
  const [activeTab, setActiveTab] = useState<OntologyTab>("public");
  const [filterExpanded, setFilterExpanded] = useState(false);
  const hasToken = Boolean(getAuthToken());

  useEffect(() => {
    void dispatch(fetchModels());
  }, [dispatch]);

  useEffect(() => {
    if (models.length > 0) {
      void dispatch(fetchOntologies(selectedModelNames));
    }
  }, [dispatch, models.length, selectedModelNames]);

  const columns: TableProps<Ontology>["columns"] = [
    {
      title: "Онтология",
      key: "name",
      render: (_, record) => (
        <Space direction="vertical" size={0}>
          <span>{record.label || record.name}</span>
          <Typography.Text type="secondary">{record.name}</Typography.Text>
        </Space>
      ),
    },
    {
      title: "Описание",
      dataIndex: "description",
      key: "description",
      render: (value: string | null) => value || "—",
    },
    {
      title: "Элементов",
      dataIndex: "elements_count",
      key: "elements_count",
      width: 120,
      render: (value?: number) => value ?? "—",
    },
    {
      title: "Действия",
      key: "actions",
      width: 220,
      render: (_, record) => (
        <Button
          type="link"
          onClick={() => navigate(`/ontologies/${record.id}`)}
        >
          Открыть компетенции
        </Button>
      ),
    },
  ];

  const modelOptions = models.map((model) => ({
    value: model.name,
    label: `${model.label || model.name}${model.compatible ? "" : " (несовместима)"}`,
  }));

  const filterControl = (
    <Space size={8} align="center">
      {filterExpanded ? (
        <Select
          mode="multiple"
          allowClear
          style={{ width: 340, maxWidth: "45vw" }}
          placeholder="Модели онтологий для отображения"
          optionFilterProp="label"
          value={selectedModelNames}
          onChange={(values: string[]) => dispatch(setSelectedModelNames(values))}
          options={modelOptions}
        />
      ) : null}
      <Tooltip
        title={
          filterExpanded
            ? "Свернуть фильтр моделей онтологий"
            : "Модели онтологий для отображения"
        }
      >
        <Button
          icon={filterExpanded ? <CloseOutlined /> : <FilterOutlined />}
          onClick={() => setFilterExpanded((value) => !value)}
        >
          {filterExpanded ? "Скрыть фильтр" : "Модели онтологий"}
        </Button>
      </Tooltip>
    </Space>
  );

  return (
    <div className="page-container">
      <Space
        style={{ width: "100%", justifyContent: "space-between", marginBottom: 16 }}
        align="center"
      >
        <Typography.Title level={3} style={{ margin: 0 }}>
          Модель целевых компетенций
        </Typography.Title>
        <Button
          icon={<SettingOutlined />}
          onClick={() => navigate("/settings")}
        >
          Настройки
        </Button>
      </Space>

      {error ? <Alert type="error" showIcon message={error} style={{ marginBottom: 16 }} /> : null}

      <Card>
        <Tabs
          activeKey={activeTab === "personal" && !hasToken ? "public" : activeTab}
          onChange={(key) => setActiveTab(key as OntologyTab)}
          tabBarExtraContent={{ right: filterControl }}
          items={[
            {
              key: "public",
              label: (
                <Space>
                  Открытые онтологии
                  <Tag>{publicOntologies.length}</Tag>
                </Space>
              ),
              children: (
                <Table<Ontology>
                  rowKey="id"
                  loading={loading}
                  columns={columns}
                  dataSource={publicOntologies}
                  pagination={false}
                  locale={{ emptyText: "Онтологий нет" }}
                />
              ),
            },
            ...(hasToken
              ? [
                  {
                    key: "personal",
                    label: (
                      <Space>
                        Личные онтологии
                        <Tag color="gold">{personalOntologies.length}</Tag>
                      </Space>
                    ),
                    children: (
                      <Table<Ontology>
                        rowKey="id"
                        loading={loading}
                        columns={columns}
                        dataSource={personalOntologies}
                        pagination={false}
                        locale={{ emptyText: "Онтологий нет" }}
                      />
                    ),
                  },
                ]
              : []),
          ]}
        />
      </Card>
    </div>
  );
}
