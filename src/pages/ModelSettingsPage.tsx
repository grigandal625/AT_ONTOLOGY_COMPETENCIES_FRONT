import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useNavigate } from "react-router";
import {
  Alert,
  App,
  Button,
  Card,
  Col,
  Divider,
  Form,
  Row,
  Select,
  Space,
  Spin,
  Tag,
  Typography,
  Upload,
} from "antd";
import { ArrowLeftOutlined, DownloadOutlined, SaveOutlined, UploadOutlined } from "@ant-design/icons";
import { getAuthToken, getErrorMessage } from "../api/client";
import { getOntologyModels } from "../api/ontologies";
import {
  createModelSettings,
  getModelSettings,
  getModelSettingsDefaults,
  getRelationshipTypeOptions,
  getTypePropertyOptions,
  getVertexTypeOptions,
  updateModelSettings,
} from "../api/modelSettings";
import type {
  ModelSettings,
  ModelSettingsDefaults,
  ModelSettingsValues,
  OntologyModel,
  SaveModelSettingsData,
} from "../types/api";

type FieldKey = keyof ModelSettingsValues;

interface PropertyRole {
  field: FieldKey;
  label: string;
}

interface TypeRole {
  field: FieldKey;
  label: string;
  propertyRoles: PropertyRole[];
}

const VERTEX_TYPE_ROLES: TypeRole[] = [
  { field: "course_element_type_name", label: "Абстрактный элемент курса/дисциплины", propertyRoles: [] },
  {
    field: "section_type_name",
    label: "Раздел",
    propertyRoles: [{ field: "section_question_field_name", label: "Свойство «вопрос»" }],
  },
  {
    field: "subsection_type_name",
    label: "Подраздел",
    propertyRoles: [{ field: "subsection_question_field_name", label: "Свойство «вопрос»" }],
  },
  {
    field: "topic_type_name",
    label: "Тема",
    propertyRoles: [{ field: "topic_question_field_name", label: "Свойство «вопрос»" }],
  },
  {
    field: "subtopic_type_name",
    label: "Подтема",
    propertyRoles: [{ field: "subtopic_question_field_name", label: "Свойство «вопрос»" }],
  },
  {
    field: "competence_type_name",
    label: "Компетенция",
    propertyRoles: [
      { field: "competence_code_field_name", label: "Свойство «код»" },
      { field: "competence_description_field_name", label: "Свойство «описание»" },
    ],
  },
];

const RELATIONSHIP_TYPE_ROLES: TypeRole[] = [
  { field: "hierarchy_relationship_type_name", label: "Иерархическая", propertyRoles: [] },
  { field: "agregation_relationship_type_name", label: "Агрегация", propertyRoles: [] },
  { field: "association_relationship_type_name", label: "Ассоциация", propertyRoles: [] },
  { field: "weak_relationship_type_name", label: "Слабая", propertyRoles: [] },
  { field: "competence_hierarchy_relationship_type_name", label: "Иерархия компетенций", propertyRoles: [] },
  {
    field: "competence_to_element_relationship_type_name",
    label: "Компетенция → элемент курса",
    propertyRoles: [
      { field: "competence_to_element_weight_field_name", label: "Свойство «вес»" },
    ],
  },
];

const ALL_ROLES = [...VERTEX_TYPE_ROLES, ...RELATIONSHIP_TYPE_ROLES];

const SETTINGS_FIELD_KEYS: FieldKey[] = ALL_ROLES.flatMap((role) => [
  role.field,
  ...role.propertyRoles.map((propertyRole) => propertyRole.field),
]);

type FieldErrors = Partial<Record<FieldKey, string>>;

function buildFieldErrors(
  values: ModelSettingsValues,
  vertexTypes: string[],
  relationshipTypes: string[],
  propertyOptionsByType: Record<string, string[]>,
): FieldErrors {
  const errors: FieldErrors = {};

  for (const role of VERTEX_TYPE_ROLES) {
    const typeName = values[role.field];
    const typeExists = vertexTypes.includes(typeName);
    if (typeName && !typeExists) {
      errors[role.field] =
        `Тип ${typeName} используется в качестве типа вершины "${role.label}" ` +
        `для формирования иерархической структуры. Данный тип не найден в выбранной ` +
        `модели онтологии. Укажите, какой использовать вместо него`;
    }
    if (typeExists) {
      const propertyOptions = propertyOptionsByType[typeName] ?? [];
      for (const propertyRole of role.propertyRoles) {
        const propertyName = values[propertyRole.field];
        if (propertyName && !propertyOptions.includes(propertyName)) {
          const propertyLabel = propertyRole.label.replace(/^Свойство «|»$/g, "");
          errors[propertyRole.field] =
            `Свойство ${propertyName} используется в качестве обязательного свойства ` +
            `(${propertyLabel}) для типа «${role.label}». Данное свойство не найдено ` +
            `у выбранного типа вершины в модели онтологии. Укажите, какое использовать вместо него`;
        }
      }
    }
  }

  for (const role of RELATIONSHIP_TYPE_ROLES) {
    const typeName = values[role.field];
    const typeExists = relationshipTypes.includes(typeName);
    if (typeName && !typeExists) {
      errors[role.field] =
        `Тип ${typeName} используется в качестве типа связи "${role.label}" ` +
        `для формирования иерархической структуры. Данный тип не найден в выбранной ` +
        `модели онтологии. Укажите, какой использовать вместо него`;
    }
    if (typeExists) {
      const propertyOptions = propertyOptionsByType[typeName] ?? [];
      for (const propertyRole of role.propertyRoles) {
        const propertyName = values[propertyRole.field];
        if (propertyName && !propertyOptions.includes(propertyName)) {
          const propertyLabel = propertyRole.label.replace(/^Свойство «|»$/g, "");
          errors[propertyRole.field] =
            `Свойство ${propertyName} используется в качестве обязательного свойства ` +
            `(${propertyLabel}) для типа связи «${role.label}». Данное свойство не найдено ` +
            `у выбранного типа связи в модели онтологии. Укажите, какое использовать вместо него`;
        }
      }
    }
  }

  return errors;
}

export default function ModelSettingsPage() {
  const navigate = useNavigate();
  const { message } = App.useApp();
  const [form] = Form.useForm<ModelSettingsValues>();
  const hasToken = Boolean(getAuthToken());

  const [models, setModels] = useState<OntologyModel[]>([]);
  const [settings, setSettings] = useState<ModelSettings[]>([]);
  const [defaults, setDefaults] = useState<ModelSettingsDefaults | null>(null);
  const [selectedModelId, setSelectedModelId] = useState<string | undefined>();
  const [selectedSettingsId, setSelectedSettingsId] = useState<string | null>(null);
  const [vertexTypes, setVertexTypes] = useState<string[]>([]);
  const [relationshipTypes, setRelationshipTypes] = useState<string[]>([]);
  const [propertyOptionsByType, setPropertyOptionsByType] = useState<Record<string, string[]>>({});
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formValues, setFormValues] = useState<ModelSettingsValues | null>(null);
  const [loading, setLoading] = useState(true);
  const [optionsLoading, setOptionsLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const [modelsData, settingsData, defaultsData] = await Promise.all([
          getOntologyModels(false),
          getModelSettings(),
          getModelSettingsDefaults(),
        ]);
        if (!active) return;
        setModels(modelsData);
        setSettings(settingsData);
        setDefaults(defaultsData);
      } catch (err) {
        if (active) setError(getErrorMessage(err));
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  const selectedModel = models.find((model) => model.id === selectedModelId);

  const fetchPropertiesSafe = async (modelId: string, typeName: string): Promise<string[]> => {
    if (!typeName) return [];
    try {
      return await getTypePropertyOptions(modelId, typeName);
    } catch {
      return [];
    }
  };

  const collectRequiredPropertyTypes = (
    values: ModelSettingsValues,
    vertexTypeOptions: string[],
    relationshipTypeOptions: string[],
  ): string[] => {
    const typeNames = new Set<string>();
    for (const role of VERTEX_TYPE_ROLES) {
      if (role.propertyRoles.length && vertexTypeOptions.includes(values[role.field])) {
        typeNames.add(values[role.field]);
      }
    }
    for (const role of RELATIONSHIP_TYPE_ROLES) {
      if (role.propertyRoles.length && relationshipTypeOptions.includes(values[role.field])) {
        typeNames.add(values[role.field]);
      }
    }
    return Array.from(typeNames);
  };

  const loadPropertiesForTypes = async (
    modelId: string,
    typeNames: string[],
  ): Promise<Record<string, string[]>> => {
    const entries = await Promise.all(
      typeNames.map(async (typeName) => [typeName, await fetchPropertiesSafe(modelId, typeName)] as const),
    );
    return Object.fromEntries(entries);
  };

  const validateValues = (
    values: ModelSettingsValues,
    vertexTypeOptions: string[],
    relationshipTypeOptions: string[],
    propertyMap: Record<string, string[]>,
  ) => {
    const errors = buildFieldErrors(
      values,
      vertexTypeOptions,
      relationshipTypeOptions,
      propertyMap,
    );
    setFieldErrors(errors);
    return errors;
  };

  const buildDefaultsValues = (): ModelSettingsValues => ({
    course_element_type_name: defaults?.course_element_type_name ?? "",
    section_type_name: defaults?.section_type_name ?? "",
    subsection_type_name: defaults?.subsection_type_name ?? "",
    topic_type_name: defaults?.topic_type_name ?? "",
    subtopic_type_name: defaults?.subtopic_type_name ?? "",
    competence_type_name: defaults?.competence_type_name ?? "",
    hierarchy_relationship_type_name: defaults?.hierarchy_relationship_type_name ?? "",
    agregation_relationship_type_name: defaults?.agregation_relationship_type_name ?? "",
    association_relationship_type_name: defaults?.association_relationship_type_name ?? "",
    weak_relationship_type_name: defaults?.weak_relationship_type_name ?? "",
    competence_hierarchy_relationship_type_name:
      defaults?.competence_hierarchy_relationship_type_name ?? "",
    competence_to_element_relationship_type_name:
      defaults?.competence_to_element_relationship_type_name ?? "",
    section_question_field_name: defaults?.section_question_field_name ?? "",
    subsection_question_field_name: defaults?.subsection_question_field_name ?? "",
    topic_question_field_name: defaults?.topic_question_field_name ?? "",
    subtopic_question_field_name: defaults?.subtopic_question_field_name ?? "",
    competence_code_field_name: defaults?.competence_code_field_name ?? "",
    competence_description_field_name: defaults?.competence_description_field_name ?? "",
    competence_to_element_weight_field_name:
      defaults?.competence_to_element_weight_field_name ?? "",
  });

  const handleSelectModel = async (modelId: string) => {
    setSelectedModelId(modelId);
    setFieldErrors({});
    setPropertyOptionsByType({});
    setFormValues(null);
    const model = models.find((item) => item.id === modelId);
    if (!model) return;
    setOptionsLoading(true);
    setError(null);
    try {
      const [vertexTypeOptions, relationshipTypeOptions] = await Promise.all([
        getVertexTypeOptions(modelId),
        getRelationshipTypeOptions(modelId),
      ]);
      setVertexTypes(vertexTypeOptions);
      setRelationshipTypes(relationshipTypeOptions);
      const existing = settings.find((item) => item.ontology_model_name === model.name);
      const values: ModelSettingsValues = existing
        ? {
            course_element_type_name: existing.course_element_type_name,
            section_type_name: existing.section_type_name,
            subsection_type_name: existing.subsection_type_name,
            topic_type_name: existing.topic_type_name,
            subtopic_type_name: existing.subtopic_type_name,
            competence_type_name: existing.competence_type_name,
            hierarchy_relationship_type_name: existing.hierarchy_relationship_type_name,
            agregation_relationship_type_name: existing.agregation_relationship_type_name,
            association_relationship_type_name: existing.association_relationship_type_name,
            weak_relationship_type_name: existing.weak_relationship_type_name,
            competence_hierarchy_relationship_type_name:
              existing.competence_hierarchy_relationship_type_name,
            competence_to_element_relationship_type_name:
              existing.competence_to_element_relationship_type_name,
            section_question_field_name: existing.section_question_field_name,
            subsection_question_field_name: existing.subsection_question_field_name,
            topic_question_field_name: existing.topic_question_field_name,
            subtopic_question_field_name: existing.subtopic_question_field_name,
            competence_code_field_name: existing.competence_code_field_name,
            competence_description_field_name: existing.competence_description_field_name,
            competence_to_element_weight_field_name:
              existing.competence_to_element_weight_field_name,
          }
        : buildDefaultsValues();
      form.setFieldsValue(values);
      setFormValues(values);
      setSelectedSettingsId(existing?.id ?? null);

      const requiredTypes = collectRequiredPropertyTypes(
        values,
        vertexTypeOptions,
        relationshipTypeOptions,
      );
      const propertyMap = await loadPropertiesForTypes(modelId, requiredTypes);
      setPropertyOptionsByType(propertyMap);
      validateValues(values, vertexTypeOptions, relationshipTypeOptions, propertyMap);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setOptionsLoading(false);
    }
  };

  const handleValuesChange = async (changed: Partial<ModelSettingsValues>) => {
    const baseValues: ModelSettingsValues = formValues ?? form.getFieldsValue();
    const nextValues: ModelSettingsValues = { ...baseValues, ...changed };
    setFormValues(nextValues);
    const errors = validateValues(
      nextValues,
      vertexTypes,
      relationshipTypes,
      propertyOptionsByType,
    );
    if (!selectedModelId) return;
    const changedTypeNames = new Set<string>();
    for (const role of ALL_ROLES) {
      const changedValue = changed[role.field];
      if (changedValue) changedTypeNames.add(changedValue);
    }
    const missingTypes = Array.from(changedTypeNames).filter(
      (typeName) =>
        !(typeName in propertyOptionsByType) &&
        (vertexTypes.includes(typeName) || relationshipTypes.includes(typeName)),
    );
    if (missingTypes.length > 0) {
      const loaded = await loadPropertiesForTypes(selectedModelId, missingTypes);
      const merged = { ...propertyOptionsByType, ...loaded };
      setPropertyOptionsByType(merged);
      validateValues(nextValues, vertexTypes, relationshipTypes, merged);
    } else if (Object.keys(errors).length === 0) {
      setFieldErrors({});
    }
  };

  const handleSave = async () => {
    if (!selectedModelId || !selectedModel || !hasToken) {
      message.warning("Для сохранения настроек требуется авторизация");
      return;
    }
    try {
      const values = await form.validateFields();
      setSaving(true);
      const payload: SaveModelSettingsData = {
        ontology_model_name: selectedModel.name,
        ...values,
      };
      if (selectedSettingsId) {
        await updateModelSettings(selectedSettingsId, payload);
      } else {
        await createModelSettings(payload);
      }
      const [settingsData, modelsData] = await Promise.all([
        getModelSettings(),
        getOntologyModels(false),
      ]);
      setSettings(settingsData);
      setModels(modelsData);
      const saved = settingsData.find((item) => item.ontology_model_name === selectedModel.name);
      setSelectedSettingsId(saved?.id ?? null);
      setError(null);
      message.success("Настройки сохранены");
    } catch (err) {
      if (err && typeof err === "object" && "errorFields" in err) {
        return;
      }
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDownload = () => {
    if (!selectedModel) return;
    const values = formValues ?? form.getFieldsValue();
    const payload = {
      ontology_model_name: selectedModel.name,
      ...Object.fromEntries(SETTINGS_FIELD_KEYS.map((key) => [key, values[key] ?? ""])),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `model-settings-${selectedModel.name}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleUpload = async (file: File) => {
    if (!hasToken) {
      setError("Для загрузки JSON настроек требуется авторизация (auth_token суперпользователя)");
      return;
    }
    if (!selectedModelId || !selectedModel) {
      setError("Сначала выберите модель онтологии");
      return;
    }
    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error("JSON должен содержать объект с настройками");
      }
      const data = parsed as Record<string, unknown>;
      if (
        typeof data.ontology_model_name === "string" &&
        data.ontology_model_name &&
        data.ontology_model_name !== selectedModel.name
      ) {
        throw new Error(
          `Файл относится к модели «${data.ontology_model_name}», а выбрана модель «${selectedModel.name}»`,
        );
      }
      const missingFields = SETTINGS_FIELD_KEYS.filter(
        (key) => typeof data[key] !== "string" || !(data[key] as string).trim(),
      );
      if (missingFields.length > 0) {
        throw new Error(`В JSON отсутствуют или пусты поля: ${missingFields.join(", ")}`);
      }
      const nextValues: ModelSettingsValues = { ...(formValues ?? buildDefaultsValues()) };
      for (const key of SETTINGS_FIELD_KEYS) {
        nextValues[key] = (data[key] as string).trim();
      }
      form.setFieldsValue(nextValues);
      setFormValues(nextValues);
      setError(null);
      const requiredTypes = collectRequiredPropertyTypes(
        nextValues,
        vertexTypes,
        relationshipTypes,
      );
      const missingTypes = requiredTypes.filter(
        (typeName) => !(typeName in propertyOptionsByType),
      );
      const loaded =
        missingTypes.length > 0
          ? await loadPropertiesForTypes(selectedModelId, missingTypes)
          : {};
      const merged = { ...propertyOptionsByType, ...loaded };
      setPropertyOptionsByType(merged);
      validateValues(nextValues, vertexTypes, relationshipTypes, merged);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  if (loading) {
    return (
      <div className="page-container">
        <Space style={{ width: "100%", justifyContent: "center", padding: 48 }}>
          <Spin />
        </Space>
      </div>
    );
  }

  const errorMessages = Object.values(fieldErrors).filter(Boolean);
  const compatibilityErrors = selectedModel?.errors ?? [];

  const renderTypeRole = (
    role: TypeRole,
    typeOptions: string[],
    propertyPlaceholder?: ReactNode,
  ) => {
    const typeError = fieldErrors[role.field];
    const mappedTypeName = formValues?.[role.field] ?? "";
    const propertyOptions = mappedTypeName ? propertyOptionsByType[mappedTypeName] ?? [] : [];
    const colSpan = 24 / (1 + role.propertyRoles.length);
    return (
      <Row gutter={12} key={role.field} align="top" wrap={false}>
        <Col span={colSpan}>
          <Form.Item
            name={role.field}
            label={role.label}
            rules={[{ required: true, message: "Выберите тип" }]}
            validateStatus={typeError ? "error" : undefined}
            help={typeError ? "Тип не найден в выбранной модели — укажите другой" : undefined}
          >
            <Select
              status={typeError ? "error" : undefined}
              loading={optionsLoading}
              showSearch
              optionFilterProp="label"
              placeholder={propertyPlaceholder}
              options={typeOptions.map((name) => ({ value: name, label: name }))}
            />
          </Form.Item>
        </Col>
        {role.propertyRoles.map((propertyRole) => {
          const propertyError = fieldErrors[propertyRole.field];
          return (
            <Col span={colSpan} key={propertyRole.field}>
              <Form.Item
                name={propertyRole.field}
                label={propertyRole.label}
                rules={[{ required: true, message: "Выберите свойство" }]}
                validateStatus={propertyError ? "error" : undefined}
                help={
                  propertyError
                    ? "Свойство не найдено у выбранного типа — укажите другое"
                    : undefined
                }
              >
                <Select
                  status={propertyError ? "error" : undefined}
                  showSearch
                  optionFilterProp="label"
                  placeholder="Выберите свойство"
                  options={propertyOptions.map((name) => ({ value: name, label: name }))}
                />
              </Form.Item>
            </Col>
          );
        })}
      </Row>
    );
  };

  return (
    <div className="page-container">
      <Space style={{ marginBottom: 16 }}>
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate("/")}>
          Назад
        </Button>
      </Space>

      <Typography.Title level={3} style={{ marginTop: 0 }}>
        Настройки моделей онтологий
      </Typography.Title>
      <Typography.Paragraph type="secondary">
        Для выбранной модели онтологии задаются соответствия всех типов вершин и связей, а
        также обязательные свойства: вопросы для Раздела/Подраздела/Темы/Подтемы, код и
        описание для Компетенции, вес для связи «Компетенция → элемент курса».
      </Typography.Paragraph>

      {!hasToken ? (
        <Alert
          type="info"
          showIcon
          message="Просмотр настроек доступен без авторизации; для сохранения нужен auth_token суперпользователя."
          style={{ marginBottom: 16 }}
        />
      ) : null}

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={16}>
          <Card>
            <Space direction="vertical" style={{ width: "100%" }} size="middle">
              <Space direction="vertical" style={{ width: "100%" }}>
                <Typography.Text>Модель онтологии</Typography.Text>
                <Select
                  style={{ width: "100%" }}
                  placeholder="Выберите модель онтологии"
                  value={selectedModelId}
                  onChange={(value: string) => void handleSelectModel(value)}
                  optionFilterProp="label"
                  options={models.map((model) => ({
                    value: model.id,
                    label: `${model.label || model.name} (${model.name})`,
                  }))}
                />
              </Space>

              <Form<ModelSettingsValues>
                form={form}
                layout="vertical"
                disabled={!selectedModelId}
                onValuesChange={(changed) => void handleValuesChange(changed)}
              >
                <Divider>Типы вершин</Divider>
                {VERTEX_TYPE_ROLES.map((role) => renderTypeRole(role, vertexTypes))}

                <Divider>Типы связей</Divider>
                {RELATIONSHIP_TYPE_ROLES.map((role) => renderTypeRole(role, relationshipTypes))}
              </Form>

              <Space wrap>
                <Button type="primary" icon={<SaveOutlined />} loading={saving} disabled={!selectedModelId || !hasToken} onClick={() => void handleSave()}>
                  Сохранить настройки
                </Button>
                <Button icon={<DownloadOutlined />} disabled={!selectedModelId} onClick={handleDownload}>
                  Скачать JSON
                </Button>
                <Upload
                  accept=".json,application/json"
                  showUploadList={false}
                  beforeUpload={(file) => {
                    void handleUpload(file);
                    return false;
                  }}
                >
                  <Button icon={<UploadOutlined />} disabled={!selectedModelId || !hasToken}>
                    Загрузить JSON
                  </Button>
                </Upload>
              </Space>
            </Space>
          </Card>
        </Col>

        <Col xs={24} lg={8}>
          <Card title="Проверка и ошибки">
            {!selectedModel ? (
              <Typography.Text type="secondary">
                Выберите модель онтологии, чтобы увидеть проверку настроек и совместимости.
              </Typography.Text>
            ) : (
              <Space direction="vertical" style={{ width: "100%" }} size="middle">
                <Space>
                  <Typography.Text strong>Совместимость модели:</Typography.Text>
                  <Tag color={selectedModel.compatible ? "green" : "red"}>
                    {selectedModel.compatible ? "совместима" : "несовместима"}
                  </Tag>
                </Space>

                {error ? <Alert type="error" showIcon message={error} /> : null}

                {errorMessages.length > 0 ? (
                  <Alert
                    type="error"
                    showIcon
                    message="Ошибки настроек"
                    description={
                      <div>
                        {errorMessages.map((text, index) => (
                          <div key={index} style={{ marginBottom: 6 }}>
                            {text}
                          </div>
                        ))}
                      </div>
                    }
                  />
                ) : null}

                {compatibilityErrors.length > 0 ? (
                  <Alert
                    type="warning"
                    showIcon
                    message="Ошибки совместимости модели"
                    description={
                      <ul style={{ margin: 0, paddingLeft: 18 }}>
                        {compatibilityErrors.map((item, index) => (
                          <li key={index}>{item}</li>
                        ))}
                      </ul>
                    }
                  />
                ) : null}

                {errorMessages.length === 0 &&
                compatibilityErrors.length === 0 &&
                selectedModel.compatible ? (
                  <Alert
                    type="success"
                    showIcon
                    message="Ошибок нет — модель совместима с текущими настройками."
                  />
                ) : null}
              </Space>
            )}
          </Card>
        </Col>
      </Row>
    </div>
  );
}
