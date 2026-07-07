import * as XLSX from "xlsx";
import ExcelJS from "exceljs";

export interface ImportMemberRow {
  email: string;
  name: string;
  studentId?: string;
  phone?: string;
  idCard?: string;
  faculty?: string;
  grade?: string;
  department?: string;
  position?: string;
}

export interface MemberTemplateOptions {
  departments?: string[];
  positions?: string[];
}

const HEADER_MAP: Record<string, keyof ImportMemberRow> = {
  邮箱: "email",
  email: "email",
  电子邮件: "email",
  姓名: "name",
  name: "name",
  名字: "name",
  学号: "studentId",
  studentid: "studentId",
  studentId: "studentId",
  联系方式: "phone",
  手机号: "phone",
  电话: "phone",
  phone: "phone",
  身份证号: "idCard",
  身份证: "idCard",
  idcard: "idCard",
  idCard: "idCard",
  院系: "faculty",
  学院: "faculty",
  faculty: "faculty",
  年级: "grade",
  grade: "grade",
  部门: "department",
  department: "department",
  职务: "position",
  position: "position",
  职位: "position",
};

const TEMPLATE_SHEET = "成员导入";
const OPTIONS_SHEET = "_字典选项";
const TEMPLATE_DATA_ROWS = 200;

function normalizeHeader(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "");
}

function mapHeader(value: unknown): keyof ImportMemberRow | null {
  const raw = String(value ?? "").trim();
  if (HEADER_MAP[raw]) return HEADER_MAP[raw];
  const normalized = normalizeHeader(value);
  for (const [key, field] of Object.entries(HEADER_MAP)) {
    if (normalizeHeader(key) === normalized) return field;
  }
  return null;
}

function cellValue(value: unknown): string {
  if (value == null) return "";
  return String(value).trim();
}

function pickImportSheetName(names: string[]) {
  if (names.includes(TEMPLATE_SHEET)) return TEMPLATE_SHEET;
  return names.find((n) => !n.startsWith("_")) ?? names[0];
}

function rowFromCells(cells: unknown[]) {
  return {
    email: cellValue(cells[0]),
    name: cellValue(cells[1]),
    studentId: cellValue(cells[2]) || undefined,
    phone: cellValue(cells[3]) || undefined,
    idCard: cellValue(cells[4]) || undefined,
    faculty: cellValue(cells[5]) || undefined,
    grade: cellValue(cells[6]) || undefined,
    department: cellValue(cells[7]) || undefined,
    position: cellValue(cells[8]) || undefined,
  };
}

export function parseMembersExcel(buffer: ArrayBuffer): ImportMemberRow[] {
  const workbook = XLSX.read(buffer, { type: "array" });
  const sheetName = pickImportSheetName(workbook.SheetNames);
  if (!sheetName) return [];

  const sheet = workbook.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: "",
    blankrows: false,
  });

  if (rows.length === 0) return [];

  const headerRow = rows[0] as unknown[];
  const columnMap: Partial<Record<number, keyof ImportMemberRow>> = {};

  headerRow.forEach((cell, index) => {
    const field = mapHeader(cell);
    if (field) columnMap[index] = field;
  });

  const hasEmail = Object.values(columnMap).includes("email");
  const hasName = Object.values(columnMap).includes("name");

  const dataRows = hasEmail && hasName ? rows.slice(1) : rows;

  if (!hasEmail || !hasName) {
    return dataRows
      .map((row) => rowFromCells(row as unknown[]))
      .filter((row) => row.email && row.name);
  }

  return dataRows
    .map((row) => {
      const cells = row as unknown[];
      const parsed: ImportMemberRow = { email: "", name: "" };
      Object.entries(columnMap).forEach(([index, field]) => {
        if (!field) return;
        const value = cellValue(cells[Number(index)]);
        if (field === "email" || field === "name") {
          parsed[field] = value;
        } else if (value) {
          parsed[field] = value;
        }
      });
      return parsed;
    })
    .filter((row) => row.email && row.name);
}

function triggerDownload(buffer: ArrayBuffer, filename: string) {
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/** 生成带部门/职务下拉选择的导入模板（关联组织字典） */
export async function downloadMemberTemplate(
  options: MemberTemplateOptions = {},
) {
  const departments = [...new Set(options.departments?.filter(Boolean) ?? [])];
  const positions = [...new Set(options.positions?.filter(Boolean) ?? [])];

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "CampusCloud";
  const sheet = workbook.addWorksheet(TEMPLATE_SHEET);

  sheet.columns = [
    { header: "邮箱", key: "email", width: 28 },
    { header: "姓名", key: "name", width: 12 },
    { header: "学号", key: "studentId", width: 14 },
    { header: "联系方式", key: "phone", width: 14 },
    { header: "身份证号", key: "idCard", width: 20 },
    { header: "院系", key: "faculty", width: 16 },
    { header: "年级", key: "grade", width: 10 },
    { header: "部门", key: "department", width: 16 },
    { header: "职务", key: "position", width: 14 },
  ];

  const sampleDept = departments[0] ?? "";
  const samplePos = positions[0] ?? "";
  sheet.addRow({
    email: "zhang@demo.edu",
    name: "张三",
    studentId: "2024001001",
    phone: "13800000001",
    idCard: "",
    faculty: "计算机学院",
    grade: "2024级",
    department: sampleDept,
    position: samplePos,
  });
  sheet.addRow({
    email: "li@demo.edu",
    name: "李四",
    studentId: "2024001002",
    phone: "13800000002",
    idCard: "",
    faculty: "经济管理学院",
    grade: "2023级",
    department: departments[1] ?? sampleDept,
    position: positions[1] ?? samplePos,
  });

  sheet.getRow(1).font = { bold: true };
  sheet.getRow(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFEFF6FF" },
  };

  if (departments.length > 0 || positions.length > 0) {
    const optsSheet = workbook.addWorksheet(OPTIONS_SHEET, {
      state: "veryHidden",
    });
    optsSheet.getCell(1, 1).value = "部门";
    optsSheet.getCell(1, 2).value = "职务";
    departments.forEach((name, i) => {
      optsSheet.getCell(i + 2, 1).value = name;
    });
    positions.forEach((name, i) => {
      optsSheet.getCell(i + 2, 2).value = name;
    });

    if (departments.length > 0) {
      sheet.dataValidations.add(`H2:H${TEMPLATE_DATA_ROWS}`, {
        type: "list",
        allowBlank: true,
        formulae: [
          `'${OPTIONS_SHEET}'!$A$2:$A$${departments.length + 1}`,
        ],
        showErrorMessage: true,
        errorTitle: "部门无效",
        error: "请从下拉列表中选择已在系统中维护的部门",
      });
    }

    if (positions.length > 0) {
      sheet.dataValidations.add(`I2:I${TEMPLATE_DATA_ROWS}`, {
        type: "list",
        allowBlank: true,
        formulae: [
          `'${OPTIONS_SHEET}'!$B$2:$B$${positions.length + 1}`,
        ],
        showErrorMessage: true,
        errorTitle: "职务无效",
        error: "请从下拉列表中选择已在系统中维护的职务",
      });
    }
  }

  const buffer = await workbook.xlsx.writeBuffer();
  triggerDownload(buffer, "成员导入模板.xlsx");
}

export async function readExcelFile(file: File): Promise<ImportMemberRow[]> {
  const buffer = await file.arrayBuffer();
  return parseMembersExcel(buffer);
}

export interface ExportMemberRow {
  email: string;
  name: string;
  studentId?: string;
  phone?: string;
  idCard?: string;
  faculty?: string;
  grade?: string;
  department?: string;
  position?: string;
  role: string;
  status: string;
  joinedAt: string;
}

const EXPORT_HEADERS = [
  "邮箱",
  "姓名",
  "学号",
  "联系方式",
  "身份证号",
  "院系",
  "年级",
  "部门",
  "职务",
  "角色",
  "状态",
  "加入时间",
];

const ROLE_LABELS: Record<string, string> = {
  PLATFORM_ADMIN: "平台管理员",
  SCHOOL_ADMIN: "学校管理员",
  ADVISOR: "指导老师",
  ORG_ADMIN: "社团管理员",
  MEMBER: "普通成员",
};

const STATUS_LABELS: Record<string, string> = {
  ACTIVE: "活跃",
  INACTIVE: "已退出",
  GRADUATED: "已毕业",
};

function formatExportDate(date: string) {
  return new Date(date).toLocaleString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function exportMembersExcel(
  members: ExportMemberRow[],
  filename = "成员列表.xlsx",
) {
  const rows = members.map((m) => [
    m.email,
    m.name,
    m.studentId ?? "",
    m.phone ?? "",
    m.idCard ?? "",
    m.faculty ?? "",
    m.grade ?? "",
    m.department ?? "",
    m.position ?? "",
    ROLE_LABELS[m.role] ?? m.role,
    STATUS_LABELS[m.status] ?? m.status,
    formatExportDate(m.joinedAt),
  ]);

  const ws = XLSX.utils.aoa_to_sheet([EXPORT_HEADERS, ...rows]);
  ws["!cols"] = [
    { wch: 28 },
    { wch: 12 },
    { wch: 14 },
    { wch: 14 },
    { wch: 20 },
    { wch: 16 },
    { wch: 10 },
    { wch: 14 },
    { wch: 12 },
    { wch: 12 },
    { wch: 10 },
    { wch: 20 },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "成员列表");
  XLSX.writeFile(wb, filename);
}

export interface ExportSchoolMemberRow extends ExportMemberRow {
  organization: string;
}

const SCHOOL_EXPORT_HEADERS = ["所属组织", ...EXPORT_HEADERS];

export function exportSchoolMembersExcel(
  members: ExportSchoolMemberRow[],
  filename = "全校成员.xlsx",
) {
  const rows = members.map((m) => [
    m.organization,
    m.email,
    m.name,
    m.studentId ?? "",
    m.phone ?? "",
    m.idCard ?? "",
    m.faculty ?? "",
    m.grade ?? "",
    m.department ?? "",
    m.position ?? "",
    ROLE_LABELS[m.role] ?? m.role,
    STATUS_LABELS[m.status] ?? m.status,
    formatExportDate(m.joinedAt),
  ]);

  const ws = XLSX.utils.aoa_to_sheet([SCHOOL_EXPORT_HEADERS, ...rows]);
  ws["!cols"] = [
    { wch: 20 },
    { wch: 28 },
    { wch: 12 },
    { wch: 14 },
    { wch: 14 },
    { wch: 20 },
    { wch: 16 },
    { wch: 10 },
    { wch: 14 },
    { wch: 12 },
    { wch: 12 },
    { wch: 10 },
    { wch: 20 },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "全校成员");
  XLSX.writeFile(wb, filename);
}
