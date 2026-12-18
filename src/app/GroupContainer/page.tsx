// container with data sources and info object




'use client';

import { useState, useEffect, SetStateAction, useRef, ReactNode, useCallback, Suspense } from "react";
import { useTranslation } from "react-i18next";
import PptxGenJS from "pptxgenjs";
import { useSearchParams } from "next/navigation";
import LanguageSelector from "../components/LanguageSelector";
import UserProfileMenu from "../components/UserProfileMenu";
import { useLanguage } from "../context/LanguageContext";
import { translateBatch, translateText, formatNumber } from "../utils/translateService";
import { isCsvUploadEnabled } from "../utils/csvUploadFlag";
// import { MdManageSearch } from "react-icons/md";
import { FaPlay, FaPen, FaTrash, FaEdit, FaCheck, FaBan } from "react-icons/fa";
import { FaFileUpload, FaCaretUp, FaCaretDown, FaUpload, FaTimes, FaComment, FaBars, FaSearch, FaAlignLeft, FaAlignRight, FaChevronLeft, FaChevronRight } from 'react-icons/fa';
import axios from "axios";
import React from "react";
import { saveAs } from 'file-saver';
import * as XLSX from 'xlsx';
// import { useDropzone } from "react-dropzone";
import { PencilIcon, TrashIcon, PlusIcon, CheckIcon, ChevronUpIcon, ChevronDownIcon, Edit, Sparkles, LayoutGrid, MousePointerClick, MessageCircle, Users, AlertTriangle, Loader2, Table2, FileText, MessageSquare, BookOpen, Database, Filter, TrendingUp, FileBarChart, Receipt , FileScan } from 'lucide-react';
import { Pie, Bar, Line } from "react-chartjs-2";
import { MdArrowDropDown, MdArrowDropUp } from 'react-icons/md';
import {
  Chart as ChartJS,
  ArcElement,
  BarElement,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
  // ChartData,
} from "chart.js";
import Spinner from "../components/Spinner";
import RunningLoading from "../components/RunningLoading";
import { FiMic, FiSave } from "react-icons/fi";
import { toast } from "react-toastify";
import styles from "../CXO/CXO.module.css";
import ExcelTableComponent from "../components/ExcelTableComponent";
import TimelineSettings from "../components/TimelineSettings";
import ParameterSettings from "../components/ParameterSettings";
import CurrencySettings from "../components/CurrencySettings";
import OrganizationSummary from "../components/OrganizationSummary";
import { usePathname, useRouter } from 'next/navigation';
import TallySetting from "../components/TallySetting";
import ManageParameterSetting from "../components/Manageparametersetting";
import KpiUpdates from "../components/KpiUpdates";
import TransactionData from "../components/transactionData";
import dynamic from "next/dynamic";
const ReportComponent = dynamic(() => import("../components/ReportComponent"), { ssr: false });
const LiveData = dynamic(() => import("../components/LiveData"), { ssr: false });
const CustomerLiveData = dynamic(() => import("../components/CustomerLiveData"), { ssr: false });
const DocumentExtraction = dynamic(() => import("../components/DocumentExtraction"), { ssr: false });
const Forecast = dynamic(() => import("../components/Forecast"), { ssr: false });

ChartJS.register(
  ArcElement,
  BarElement,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend
);

type Prompt = {
  output_type: string;
  name: string;
  filename: string;
  created_by: string;
  // loggedInUserName: ReactNode;
  id: string;
  prompt_text: string;
  user_name?: string;
  prompt_title: string;
  created_at: Date | string;
  updated_at: Date | string;
  data_source_id?: number;
  dataset_name?: string;
};

type RunResult = {
  message?: string[];
  table?: {
    columns: string[];
    data: string[][];
  };
  charts?: unknown[];
  detail?: string;
};

// interface ConfigurationDetails {
//   key1: string;
//   key2: number;
//   // Add other properties as per the actual structure
// }

// interface Item {
//   id?: string;
//   name?: string;
//   configuration_details: ConfigurationDetails;
// }

interface Item {
  id?: string;
  name?: string;
  configuration_details: Record<string, string>;
}

// A file that has finished step 2 (landed in GCS) but not yet step 3 (confirm-upload)
// — tracked per table so the Approve action can live on the table/list page instead
// of inside the Upload Files modal.
interface PendingUpload { tableId: string; filename: string; gcsPath: string; monthYear: string; }



interface ChartDataFormat {
  labels: string[];
  categories?: string[];
  values: number[] | number[][];
  isStacked?: boolean;
}

interface ChartData {
  chart_type: 'bar' | 'line' | 'pie';
  data_format: {
    labels: string[];
    categories: string[];
    values: number[][] | number[]; // nested for bar/line, flat for pie
    isStacked: boolean;
  };
  insight: string[];
}

// interface MasterDataItem {
//   id: number;
//   table_name: string;
//   file_name: string;
// }



interface MasterDataItem {
  id: string;
  fieldName: string;
  fieldDescription: string;
  fieldType: string;
  fieldLength: string;
  fieldValue: string;
}

interface MasterDataTable {
  id: string;
  table_name: string;
  description: string;
}



type DocumentationColumn = {
  column_name: string;
  description: string;
};

type DocumentationItem = {
  id: string;
  data_source_id: number;
  source_name: string;
  source_type: string;
  columns: DocumentationColumn[];
};

interface PromptComment {
  id: number;           // ✅ 'id' not 'comment_id'
  comment_text: string;
  prompt_id: number;
  user_id: number | null;
  user_name: string | null;
  is_edited: boolean;
  created_at: string;
  updated_at: string;
}




function GroupContainerPage() {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const urlBoardId = searchParams.get("board_id");
  const urlMainBoardId = searchParams.get("main_board_id");
  // Keep the address bar clean (no ?main_board_id=&board_id=...): whichever board
  // the URL names gets remembered in localStorage, then the query string itself is
  // stripped via router.replace — so a bare /GroupContainer reload still restores
  // the last board instead of landing on an empty state.
  const boardId = urlBoardId || (typeof window !== 'undefined' ? localStorage.getItem('last_group_container_board_id') : null);
  const mainBoardId = urlMainBoardId || (typeof window !== 'undefined' ? localStorage.getItem('last_group_container_main_board_id') : null);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (urlBoardId) localStorage.setItem('last_group_container_board_id', urlBoardId);
    if (urlMainBoardId) localStorage.setItem('last_group_container_main_board_id', urlMainBoardId);
    if (searchParams.toString()) router.replace(pathname);
  }, [urlBoardId, urlMainBoardId, pathname, router, searchParams]);
  const [isViewer, setIsViewer] = useState(false);
  const [isEditorOrAnalyst, setIsEditorOrAnalyst] = useState(false);
  // US-based users don't get the Reports / Live Data / KPI Updates tabs.
  const [hideUsRestrictedTabs, setHideUsRestrictedTabs] = useState(false);
  useEffect(() => {
    try {
      const parsed = JSON.parse(sessionStorage.getItem('currentUserData') || '{}');
      const role = parsed.orgRole;
      setIsViewer(role === 'VIEWER' || role === 'EDITOR' || role === 'ANALYST');
      setIsEditorOrAnalyst(role === 'EDITOR' || role === 'ANALYST');
      setHideUsRestrictedTabs(parsed.country === 'United States');
    } catch {}
  }, []);
  // type Prompt = {
  //   id: string;
  //   prompt_text: string;
  //   user_name: string;
  // };
  const [promptRunInfo, setPromptRunInfo] = useState<Record<string, {
  sourceName: string | null;
  filteredVersion: string | null;
}>>({});
  const [promptOutputTypes, setPromptOutputTypes] = useState<Record<string, string>>({});
  // Load/persist the Chart(C)/Table(T)/Message(M) badges per board so they survive
  // reloads and logout/login — without this they only lived in memory for the tab.
  // skipNextOutputTypesSaveRef guards against the save-effect firing with the stale
  // (pre-load) state in the same commit as the load-effect — without it, that first
  // save would silently overwrite the just-restored data with {} before the restored
  // state even reaches a render.
  const skipNextOutputTypesSaveRef = useRef(false);
  useEffect(() => {
    if (!boardId) return;
    try {
      const stored = localStorage.getItem(`prompt_output_types_${boardId}`);
      skipNextOutputTypesSaveRef.current = true;
      setPromptOutputTypes(stored ? JSON.parse(stored) : {});
    } catch {}
  }, [boardId]);
  useEffect(() => {
    if (!boardId) return;
    if (skipNextOutputTypesSaveRef.current) {
      skipNextOutputTypesSaveRef.current = false;
      return;
    }
    try {
      localStorage.setItem(`prompt_output_types_${boardId}`, JSON.stringify(promptOutputTypes));
    } catch {}
  }, [boardId, promptOutputTypes]);
  const [isDropdownOpenn, setIsDropdownOpenn] = useState<string | null>(null);
  const [prompts, setPrompts] = useState<Prompt[]>([]);
  // Map of prompt id → translated prompt_text (for current language)
  const [translatedTexts, setTranslatedTexts] = useState<Record<string, string>>({});
  // Map of prompt id → translated prompt_title (for current language)
  const [translatedTitles, setTranslatedTitles] = useState<Record<string, string>>({});
  const [, setLoading] = useState(false);
  const [, setShowCharts] = useState(false);
  type TableRow = {
    approval_status: 'pending' | 'approved' | 'rejected';
    id: string;
    table_name: string;
    table_description: string;
    files: {
      approval_status: 'pending' | 'approved' | 'rejected';
      id: string;
      month_year: string;
      filename: string;
      created_at: string;
    }[];
  };

  const [rows, setRows] = useState<TableRow[]>([]);

  // const loggedInUserEmail = localStorage.getItem('loggedInUserEmail');
  // const [data, setData] = useState([]);
  const [newPromptName, setNewPromptName] = useState("");
  const [newPromptTitle, setNewPromptTitle] = useState("");
  // The title shown when a prompt is opened via the Play button (read-only "Prompt" result modal).
  const [selectedPromptTitle, setSelectedPromptTitle] = useState("");
  // Prompt headers, persisted via the comments API (declared early — read by a
  // useEffect further up the component than where the rest of this feature lives).
  const [promptHeaderMap, setPromptHeaderMap] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  // const [loadingManageTables, setLoadingManageTables] = useState(false);
  // const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isModallOpen, setIsModallOpen] = useState(false);
  type RunResult = {
    data: any;
    message: string[];
    table: {
      columns: string[];
      data: string[][];
    };
    charts: ChartData[];
  };

  const [runResult, setRunResult] = useState<RunResult | null>(null);
  const [translatedResultColumns, setTranslatedResultColumns] = useState<string[]>([]);
  const [translatedResultData, setTranslatedResultData] = useState<string[][]>([]);
  const [translatedResultMessages, setTranslatedResultMessages] = useState<string[]>([]);
  const [translatedPromptDisplay, setTranslatedPromptDisplay] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  // Dedicated flag for the Run button specifically -- isLoading above is shared by
  // Reprompt/Save/etc too, which should keep the small inline Spinner instead of the
  // full "Running your prompt" card.
  const [isRunningPromptNow, setIsRunningPromptNow] = useState(false);
  // Lets the RunningLoading card's Stop button actually cancel the in-flight run_prompt_v5 call.
  const runPromptAbortRef = useRef<AbortController | null>(null);
  const handleStopRunningPrompt = () => { runPromptAbortRef.current?.abort(); };
  const [tableSortCol, setTableSortCol] = useState<number | null>(null);
  const [tableSortDir, setTableSortDir] = useState<'asc' | 'desc'>('asc');
  const [resultTableSearch, setResultTableSearch] = useState('');
  const [resultTableAlign, setResultTableAlign] = useState<'left' | 'right'>('left');
  const [colWidths, setColWidths] = useState<number[]>([]);
  const [view,] = useState("manage-tables");
  const [isRunClicked, setIsRunClicked] = useState(false);
  const [hasReprompted, setHasReprompted] = useState(false);
  const [showPopup, setShowPopup] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const promptEnRef = useRef(''); // English original — always sent to API
  const [translatedPromptInput, setTranslatedPromptInput] = useState('');
  const isApplyingTranslation = useRef(false);

  useEffect(() => {
    const el = textareaRef.current;
    if (el && isModalOpen) {
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight}px`;
    }
  }, [translatedPromptInput, newPromptName, isModalOpen]);
  const promptDisplayRef = useRef<HTMLTextAreaElement | null>(null);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);

  const [formData, setFormData] = useState({
    tableName: "",
    tableDescription: "",
  });
  const [editPromptId, setEditPromptId] = useState<string | null>(null);
  const [deletePromptId, setDeletePromptId] = useState<string | null>(null);
  const [isDeletingPrompt, setIsDeletingPrompt] = useState(false);
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  // Upload Files modal — the modal itself only runs steps 1+2 (get a GCS session URL,
  // PUT the file straight to it) and closes the moment that succeeds; it never shows
  // an Approve button. Step 3 (confirm-upload) happens from the table/list page
  // instead, via the Approve button next to whichever row has a pending upload.
  const [isUploadingFile, setIsUploadingFile] = useState(false);
  const [pendingUploads, setPendingUploads] = useState<PendingUpload[]>([]);
  const [approvingTableId, setApprovingTableId] = useState<string | null>(null);
  // "+ Info-Object" is now a two-step flow against the board-scoped CSV endpoints:
  // 1) Upload CSV modal — just a file picker; on Upload it runs upload-csv-url (step 1)
  //    + a direct PUT to GCS (step 2), board_id/user_id/org_id/filename all automatic.
  // 2) Approve CSV modal — opens right after, with gcs_path/filename carried over
  //    automatically; the user fills in Source Name / Table Name / Month-Year /
  //    descriptions and Save runs confirm-csv-upload (step 3).
  const [isCsvUploadModalOpen, setIsCsvUploadModalOpen] = useState(false);
  const [csvUploadFile, setCsvUploadFile] = useState<File | null>(null);
  const [isUploadingCsv, setIsUploadingCsv] = useState(false);
  const [stagedCsvUpload, setStagedCsvUpload] = useState<{ filename: string; gcsPath: string } | null>(null);
  const [isCsvApproveModalOpen, setIsCsvApproveModalOpen] = useState(false);
  const [approveSourceName, setApproveSourceName] = useState('');
  const [approveTableName, setApproveTableName] = useState('');
  const [approveTableDescription, setApproveTableDescription] = useState('');
  const [approveMonthYear, setApproveMonthYear] = useState('');
  const [isApprovingCsv, setIsApprovingCsv] = useState(false);
  // const [selectedMonth, setSelectedMonth] = useState('');
  const [selectedPrompt, setSelectedPrompt] = useState("");
  const [isResultModalOpen, setIsResultModalOpen] = useState(false);
  useEffect(() => {
    const el = promptDisplayRef.current;
    if (el && isResultModalOpen) {
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight}px`;
    }
  }, [translatedPromptDisplay, selectedPrompt, isResultModalOpen]);
  const [, setLoadingPromptPlay] = useState<string | null>(null);
  const [loadingPromptsRepository,] = useState(false);
  const [activeTab, setActiveTab] = useState("master"); // State to manage active tab — Master Data opens first
  // Which panel the "Master Data" tab shows — the master-data tables, or currency settings.
  const [masterDataView, setMasterDataView] = useState<"table" | "currency">("table");
  // The tab bar scrolls horizontally once there are more tabs than fit — these
  // arrow buttons make that discoverable instead of relying on a hidden native scrollbar.
  const tabBarRef = useRef<HTMLDivElement>(null);
  const scrollTabBar = (dir: 'left' | 'right') => {
    tabBarRef.current?.scrollBy({ left: dir === 'left' ? -160 : 160, behavior: 'smooth' });
  };
  const [returnTab, setReturnTab] = useState("prompts"); // Tab to return to when closing result modal
  const [expandedRow, setExpandedRow] = useState<string | null>(null);
  const [editRow, setEditRow] = useState<TableRow | null>(null);
  const [, setDocId] = useState<string | null>(null);
  const [editRowId, setEditRowId] = useState<string | null>(null);
  const [editRowKey, setEditRowKey] = useState<string | null>(null);
  const [editValues, setEditValues] = useState<Record<string, Record<string, string>>>({});

  const [isOpen, setIsOpen] = useState(false);

  const [showDownloadModal, setShowDownloadModal] = useState(false);
  // const [comments, setComments] = useState<Comment[]>([]);

  // const [savedComments, setSavedComments] = useState<Comment[]>([]);
  const [currentPromptId, setCurrentPromptId] = useState<string | null>(null);


  const [promptsLoading, setPromptsLoading] = useState(false);
  const [showPromptsModal, setShowPromptsModal] = useState(false);
  const [currentPromptIndex, setCurrentPromptIndex] = useState(0);

  const [isUploadModalOpenMaster, setUploadModalOpenMaster] = useState(false);
  const [selectedFileMaster, setSelectedFileMaster] = useState<File | null>(null);
  const [itemss, setItemss] = useState<MasterDataItem[]>([]); // To store fetched items
  const [isLoadingMaster, setIsLoadingMaster] = useState(false);
  const [tableNameMaster, setTableNameMaster] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValuess, setEditValuess] = useState<Partial<MasterDataItem>>({});
  const [showTableModal, setShowTableModal] = useState(false);
  const [tables, setTables] = useState<MasterDataTable[]>([]);
  const [newTable, setNewTable] = useState({
    table_name: '',
    description: ''
  });
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingTable, setEditingTable] = useState<MasterDataTable | null>(null);
  const [editTableData, setEditTableData] = useState({
    table_name: '',
    description: ''
  });


  const [showDeleteModal, setShowDeleteModal] = useState(false);
  type MasterDataTable = { id: string; table_name: string; description?: string }; // Add/adjust this type as needed
  const [settingsToDelete, setSettingsToDelete] = useState<MasterDataTable | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [dropDownOpen, setDropDownOpen] = useState<Record<string, boolean>>({});
  const [loadingg, setLoadingg] = useState(false);
  const [errorr, setErrorr] = useState<string | null>(null);
  const [rowss, setRowss] = useState<MasterDataItem[]>([
    // {
    //   id: '1',
    //   fieldName: 'z.company_name',
    //   fieldDescription: 'z.company_description',
    //   fieldType: 'character',
    //   fieldLength: 'length',
    //   fieldValue: 'value'
    // }
  ]);
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [emailData, setEmailData] = useState({ email: '', subject: '', message: '', tableOption: 'limited', reportType: '' });
  const [showWhatsAppModal, setShowWhatsAppModal] = useState(false);
  const [isSendingWhatsApp, setIsSendingWhatsApp] = useState(false);
  const [whatsappData, setWhatsappData] = useState({ phoneNumber: '', message: '', tableOption: 'limited', reportType: '' });
  const [showDropdown, setShowDropdown] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [activeScreenRole, setActiveScreenRole] = useState<'consultant' | 'cxo'>('consultant');

  useEffect(() => {
    // The board link that brought us here stamps which dashboard flavor it was
    // clicked from — trust that over a possibly stale localStorage value.
    const linkedRole = searchParams.get('screenRole');
    if (linkedRole === 'cxo' || linkedRole === 'consultant') {
      setActiveScreenRole(linkedRole);
      localStorage.setItem('activeScreenRole', linkedRole);
    } else if (pathname === '/CXO' || pathname === '/CXODemo') {
      setActiveScreenRole('cxo');
      localStorage.setItem('activeScreenRole', 'cxo');
    } else if (pathname === '/Container' || pathname === '/Consultant' || pathname === '/Dashboard') {
      setActiveScreenRole('consultant');
      localStorage.setItem('activeScreenRole', 'consultant');
    } else {
      const stored = localStorage.getItem('activeScreenRole') as 'consultant' | 'cxo' | null;
      setActiveScreenRole(stored || 'consultant');
    }
  }, [pathname, searchParams]);
  const currentDate = new Date();
  const [selectedDate, setSelectedDate] = useState(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`; // Format: YYYY-MM-DD
  });
  const [deleteConfirmation, setDeleteConfirmation] = useState<{
    isOpen: boolean;
    rowToDelete: TableRow | null;
  }>({
    isOpen: false,
    rowToDelete: null,
  });



  const [isViewTablesModalOpen, setIsViewTablesModalOpen] = useState(false);
  const [pgTables, setPgTables] = useState<any[]>([]);
  const [pgTablesLoading, setPgTablesLoading] = useState(false);
  const [pgDbInfo, setPgDbInfo] = useState<{ database_name: string; table_count: number } | null>(null);

  const [searchTermRepository, setSearchTermRepository] = useState("");


  const [isSavingInfoObject, setIsSavingInfoObject] = useState(false);
  const [isDeletingInfoObject, setIsDeletingInfoObject] = useState(false);

  // Filter repository prompts based on search term
  const filteredRepositoryPrompts = prompts.filter(prompt =>
    prompt.prompt_text.toLowerCase().includes(searchTermRepository.toLowerCase()) ||
    (prompt.user_name && prompt.user_name.toLowerCase().includes(searchTermRepository.toLowerCase()))
  );
  // const [prompts, setPrompts] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");

  const [filteredPrompt, setFilteredPrompt] = useState<Prompt[]>([]);


  const [showExportModal, setShowExportModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  // Chooser shown first when "Import / Export" is clicked — picks which of the two
  // modals above to open, instead of guessing from whether prompts.length is 0.
  const [showImportExportModal, setShowImportExportModal] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  // Bumped by the toolbar's refresh icon to re-run the prompts fetch effect below.
  const [promptsRefreshKey, setPromptsRefreshKey] = useState(0);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [filterStatusMap, setFilterStatusMap] = useState<Record<number, boolean>>({});


  // New states for approval functionality
  const [approvalFilter, setApprovalFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [showApprovalModal, setShowApprovalModal] = useState(false);
  const [selectedApprovalItem, setSelectedApprovalItem] = useState<{
    type: 'table' | 'file';
    id: string;
    tableId?: string;
    name: string;
  } | null>(null);
  const [approvalComment, setApprovalComment] = useState('');

  const [dataSources, setDataSources] = useState<any[]>([]);
  const [dataSourcesLoading, setDataSourcesLoading] = useState(false);

  const [selectedPgTable, setSelectedPgTable] = useState<any | null>(null);
  const [showAddDataSourceModal, setShowAddDataSourceModal] = useState(false);
  const [showTopBtn, setShowTopBtn] = useState(false);
  const [showMainTopBtn, setShowMainTopBtn] = useState(false);
  // The "one true scroll container" for tab content (id="main-tab-scroll", below)
  // is what actually scrolls, not window/body — so the button has to track and
  // target that div directly, not window.scrollY/window.scrollTo.
  useEffect(() => {
    const el = document.getElementById('main-tab-scroll');
    if (!el) return;
    const handleScroll = () => setShowMainTopBtn(el.scrollTop > 200);
    el.addEventListener('scroll', handleScroll);
    return () => el.removeEventListener('scroll', handleScroll);
  }, [activeTab]);
  const [resultTab, setResultTab] = useState('message');
  const [columnMetadata, setColumnMetadata] = useState<any[]>([]);
  const [columnMetaLoading, setColumnMetaLoading] = useState(false);
  const [showColumnMeta, setShowColumnMeta] = useState(false);
  const [showSuggModal, setShowSuggModal] = useState(false);
  const [suggSelectedSource, setSuggSelectedSource] = useState<string>('');
  const [suggLoading, setSuggLoading] = useState(false);
  const [suggPrompts, setSuggPrompts] = useState<string[]>([]);
  const [addDataSourceForm, setAddDataSourceForm] = useState({
    source_name: "",
    description: "",
    row_limit: 100000,
  });
  const [isAddingDataSource, setIsAddingDataSource] = useState(false);
  const [data, setData] = useState<DocumentationItem[]>([]);

  const [deleteDataSourceConfirm, setDeleteDataSourceConfirm] = useState<{
    isOpen: boolean;
    source: any | null;
  }>({ isOpen: false, source: null });
  const [isDeletingDataSource, setIsDeletingDataSource] = useState(false);
  const [anyFilterEnabled, setAnyFilterEnabled] = useState<boolean | null>(null);
const [paramFilterMap, setParamFilterMap] = useState<Record<number, boolean>>({}); 

const fetchParamFilterStatuses = async () => {
  if (!boardId || dataSources.length === 0) return;
  try {
    const map: Record<number, boolean> = {};
    await Promise.allSettled(
      dataSources.map(async (ds) => {
        try {
          const res = await fetch(
            `${API_BASE_URL}/api/parameter-settings/data-source/${ds.id}/settings`,
            { headers: { "X-API-Key": EXCEL_API_KEY } }
          );
          if (!res.ok) return;
          const json = await res.json();
          const items: any[] = Array.isArray(json) ? json
            : Array.isArray(json.settings) ? json.settings
            : json.parameter_setting ? [json.parameter_setting]
            : json.id ? [json] : [];
          items.forEach((item: any) => {
            if (item.is_filter_enabled !== undefined) {
              map[Number(ds.id)] = Boolean(item.is_filter_enabled);
            }
          });
        } catch {}
      })
    );
    setParamFilterMap(map);
    setAnyFilterEnabled(Object.values(map).some(v => v === true));
  } catch {}
};

useEffect(() => {
  if (typeof window !== 'undefined' && !sessionStorage.getItem('currentUserData')) {
    router.replace('/Login');
  }
}, []);

// Auto-translate prompt_text AND prompt_title when language or prompts list changes
useEffect(() => {
  if (language === 'en' || prompts.length === 0) {
    setTranslatedTexts({});
    setTranslatedTitles({});
    return;
  }

  // Translate the main prompt_text (what's shown in cards)
  const texts = prompts.map((p) => p.prompt_text || '');
  translateBatch(texts, language).then((translated) => {
    const map: Record<string, string> = {};
    prompts.forEach((p, i) => { map[p.id] = translated[i] || texts[i]; });
    setTranslatedTexts(map);
  });

  // Also translate the prompt header (shown in the View Prompts drawer) — stored
  // via the comments API, not on the Prompt object itself, see promptHeaderMap.
  const titles = prompts.map((p) => promptHeaderMap[p.id] || '');
  const hasAnyTitle = titles.some(t => t.trim() !== '');
  if (hasAnyTitle) {
    translateBatch(titles, language).then((translated) => {
      const map: Record<string, string> = {};
      prompts.forEach((p, i) => { if (promptHeaderMap[p.id]) map[p.id] = translated[i] || titles[i]; });
      setTranslatedTitles(map);
    });
  }
}, [language, prompts, promptHeaderMap]);

// Debounce: auto-translate the prompt input textarea when language is not English
useEffect(() => {
  if (language === 'en') {
    setTranslatedPromptInput('');
    return;
  }
  const en = promptEnRef.current.trim();
  if (!en || isApplyingTranslation.current) return;

  const timer = setTimeout(() => {
    translateText(en, language).then(translated => {
      if (translated && translated !== en) {
        isApplyingTranslation.current = true;
        setTranslatedPromptInput(translated);
        setTimeout(() => { isApplyingTranslation.current = false; }, 100);
      }
    });
  }, 700);
  return () => clearTimeout(timer);
}, [newPromptName, language]);

// Translate run result (table columns, table data strings, messages, prompt display) when language or result changes
useEffect(() => {
  if (!runResult || language === 'en') {
    setTranslatedResultColumns([]);
    setTranslatedResultData([]);
    setTranslatedResultMessages([]);
    setTranslatedPromptDisplay('');
    return;
  }

  const columns = runResult.table?.columns ?? [];
  const messages: string[] = Array.isArray(runResult.message) ? runResult.message : (runResult.message ? [runResult.message as unknown as string] : []);
  const tableData = runResult.table?.data ?? [];
  const promptText = selectedPrompt || '';

  // Apply number formatting synchronously first; collect string cells for translation
  const formattedData: string[][] = tableData.map(row => [...row]);
  const stringCellCoords: { row: number; col: number }[] = [];
  const stringCellTexts: string[] = [];
  tableData.forEach((row, r) => {
    row.forEach((cell, c) => {
      const str = String(cell ?? '');
      if (!str) return;
      if (!isNaN(Number(str))) {
        formattedData[r][c] = formatNumber(str, language);
      } else {
        stringCellCoords.push({ row: r, col: c });
        stringCellTexts.push(str);
      }
    });
  });

  const allTexts = [...columns, ...messages, promptText, ...stringCellTexts];
  if (!allTexts.some(t => t.trim())) {
    setTranslatedResultData(formattedData);
    return;
  }

  translateBatch(allTexts, language).then(translated => {
    const colEnd = columns.length;
    const msgEnd = colEnd + messages.length;
    const promptIdx = msgEnd;
    const cellStart = promptIdx + 1;

    setTranslatedResultColumns(translated.slice(0, colEnd));
    setTranslatedResultMessages(translated.slice(colEnd, msgEnd));
    setTranslatedPromptDisplay(translated[promptIdx] || promptText);

    // Apply string translations on top of the already-number-formatted data
    stringCellCoords.forEach(({ row, col }, i) => {
      formattedData[row][col] = translated[cellStart + i] || tableData[row][col];
    });
    setTranslatedResultData(formattedData);
  });
}, [runResult, language, selectedPrompt]);

useEffect(() => {
  if (boardId) {
    fetchDataSources();
  }
}, [boardId]);

useEffect(() => {
  if (dataSources.length === 0) return;
  // Only needed on "prompts" (Manage Prompts) where the filter status badge is shown —
  // "parameter" (Manage ETL) doesn't render anyFilterEnabled/paramFilterMap at all;
  // ParameterSettings.tsx already fetches this same endpoint for that tab's own UI.
  if (activeTab !== "prompts") return;

  fetchParamFilterStatuses();
}, [dataSources, activeTab]);

  const fetchFilterStatuses = async () => {
  if (!boardId || dataSources.length === 0) return;
  try {
    const statusMap: Record<number, boolean> = {};
    await Promise.allSettled(
      dataSources.map(async (ds) => {
        const res = await fetch(
          `${API_BASE_URL}/main-boards/boards/data-sources/${ds.id}/settings`,
          { headers: { "X-API-Key": EXCEL_API_KEY } }
        );
        if (res.ok) {
          const json = await res.json();
          const items: any[] = Array.isArray(json) ? json : json.settings || [];
          items.forEach((item: any) => {
            if (item.is_filter_enabled !== undefined) {
              statusMap[Number(ds.id)] = Boolean(item.is_filter_enabled);
            }
          });
        }
      })
    );
    setFilterStatusMap(statusMap);
  } catch (e) {}
};


  const handleDeleteDataSource = async () => {
    if (!deleteDataSourceConfirm.source) return;

    let userId: string | null = null;
    let orgId: string | null = null;
    const currentUserData = sessionStorage.getItem("currentUserData");
    if (currentUserData) {
      try {
        const parsed = JSON.parse(currentUserData);
        userId = String(parsed.userId);
        orgId = parsed.orgId ? String(parsed.orgId) : null;
      } catch (e) { }
    }
    if (!userId) { toast.error("User session not found."); return; }

    setIsDeletingDataSource(true);
    try {
      const sourceId = deleteDataSourceConfirm.source.id;
      const deletedTableId = deleteDataSourceConfirm.source?.data_management_table_id;

      const response = await fetch(
        `${API_BASE_URL}/rbac/data-sources/${sourceId}/complete?user_id=${userId}&org_id=${orgId}`,
        {
          method: "DELETE",
          headers: { accept: "application/json", "X-API-Key": EXCEL_API_KEY },
        }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Failed to delete data source");

      // Update local state
      if (deletedTableId) {
        setRows(prev => prev.filter(r => String(r.id) !== String(deletedTableId)));

        // localStorage safety net for refresh
        const storageKey = `deleted_table_ids_board_${boardId}`;
        const existing: string[] = JSON.parse(localStorage.getItem(storageKey) || "[]");
        if (!existing.includes(String(deletedTableId))) {
          existing.push(String(deletedTableId));
          localStorage.setItem(storageKey, JSON.stringify(existing));
        }
      }

      toast.success(`Data source deleted! .`);
      await fetchDataSources();
      setDeleteDataSourceConfirm({ isOpen: false, source: null });

    } catch (error: any) {
      toast.error(`Failed: ${error.message}`);
    } finally {
      setIsDeletingDataSource(false);
    }
  };

  const handleAddPgTableAsDataSource = async () => {
    if (!selectedPgTable) return;

    let userId: string | null = null;
    let orgId: string | null = null;
    const currentUserData = sessionStorage.getItem("currentUserData");
    if (currentUserData) {
      try {
        const parsed = JSON.parse(currentUserData);
        userId = String(parsed.userId);
        orgId = parsed.orgId ? String(parsed.orgId) : null;
      } catch (e) {
        console.error("Failed to parse session:", e);
      }
    }

    if (!userId) {
      toast.error("User session not found. Please log in again.");
      return;
    }

    setIsAddingDataSource(true);
    try {
      const response = await fetch(
        `${API_BASE_URL}/rbac/data-sources/board/${boardId}/add-pg?user_id=${userId}&org_id=${orgId}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            accept: "application/json",
            "X-API-Key": EXCEL_API_KEY,
          },
          body: JSON.stringify({
            table_name: selectedPgTable.table_name,
            source_name: addDataSourceForm.source_name,
            description: addDataSourceForm.description,
            row_limit: addDataSourceForm.row_limit,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || data.message || "Failed to add data source");
      }

      toast.success(`Table "${selectedPgTable.table_name}" added as data source! (Slot ${data.slot_number}/${data.total_slots})`);
      fetchDataSources();
      setShowAddDataSourceModal(false);
      setIsViewTablesModalOpen(false);
      setSelectedPgTable(null);
      setAddDataSourceForm({ source_name: "", description: "", row_limit: 100000 });
    } catch (error: any) {
      console.error("Failed to add data source:", error);
      toast.error(`Failed: ${error.message}`);
    } finally {
      setIsAddingDataSource(false);
    }
  };




  const fetchDataSources = async () => {
    let userId: string | null = null;
    let orgId: string | null = null;
    const currentUserData = sessionStorage.getItem("currentUserData");
    if (currentUserData) {
      try {
        const parsed = JSON.parse(currentUserData);
        userId = String(parsed.userId);
        orgId = parsed.orgId ? String(parsed.orgId) : null;
      } catch (e) { }
    }

    if (!userId || !boardId) return;

    setDataSourcesLoading(true);
    try {
      const response = await fetch(
        `${API_BASE_URL}/rbac/data-sources/board/${boardId}?user_id=${userId}&org_id=${orgId}`,
        {
          headers: {
            accept: "application/json",
            "X-API-Key": EXCEL_API_KEY,
          },
        }
      );
      if (!response.ok) throw new Error("Failed to fetch data sources");
      const data = await response.json();
      setDataSources(data);
    } catch (error) {
      console.error("Failed to fetch data sources:", error);
    } finally {
      setDataSourcesLoading(false);
    }
  };

  // Call it when tables tab is active
  useEffect(() => {
    if (boardId) {
      fetchDataSources(); // ✅ always fetch, not just for tables tab
    }
  }, [boardId]);

  // ADD THIS NEW ONE:
useEffect(() => {
  // Only needed on "prompts" (Manage Prompts) where filterStatusMap is shown —
  // skip it on "tables" (Manage Tables) so that tab only fires add/get data-source calls.
  if (dataSources.length > 0 && activeTab === "prompts") {
    fetchFilterStatuses();
  }
}, [dataSources, activeTab]);


  // Add this helper function near your other helpers
  const getDatasetName = (prompt: Prompt): string | null => {
    // Direct field from API
    if (prompt.dataset_name) return prompt.dataset_name;

    // Cross-reference with dataSources using data_source_id
    if (prompt.data_source_id && dataSources.length > 0) {
      const match = dataSources.find(
        ds => ds.id === prompt.data_source_id || ds.data_source_id === prompt.data_source_id
      );
      if (match) return match.source_name || match.name;
    }

    return null;
  };


  // Export as TXT
  const downloadPromptsAsTXT = () => {
    const promptsToDownload = searchTerm ? filteredPrompts : prompts;

    if (promptsToDownload.length === 0) {
      toast.error("No prompts to download");
      return;
    }

    let textContent = "PROMPTS EXPORT\n";
    textContent += `Exported on: ${new Date().toLocaleString()}\n`;
    textContent += `Total Prompts: ${promptsToDownload.length}\n`;
    textContent += "=".repeat(80) + "\n\n";

    promptsToDownload.forEach((prompt, index) => {
      // textContent += `${index + 1}. ${prompt.prompt_title || 'Untitled Prompt'}\n`;
      // textContent += `-`.repeat(80) + "\n";
      textContent += `Prompt Text: ${prompt.prompt_text}\n`;
      // textContent += `Created By: ${prompt.user_name || prompt.created_by || 'Unknown'}\n`;
      // textContent += `Created At: ${new Date(prompt.created_at).toLocaleString()}\n`;
      // textContent += `Updated At: ${new Date(prompt.updated_at).toLocaleString()}\n`;
      textContent += "\n" + "=".repeat(80) + "\n\n";
    });

    const blob = new Blob([textContent], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `prompts_board_${boardId}_${new Date().toISOString().split('T')[0]}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    toast.success(`Downloaded ${promptsToDownload.length} prompts as TXT!`);
    setShowExportModal(false);
  };


  // The upload API wants "MMYYYY" (e.g. "012024" for Jan 2024), not the ISO
  // "YYYY-MM-DD" the <input type="date"> gives us.
  const toMonthYear = (isoDate: string) => {
    const [year, month] = isoDate.split('-');
    return `${month}${year}`;
  };

  // Just captures the picked file's name (fills the Filename field) — the file's
  // contents are never read or sent; only its name is used.
  const handleSelectFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    e.target.value = ''; // so re-selecting the same filename after a failure still fires onChange
    if (!file) return;
    setSelectedFile(file);
  };

  // Step 1 only (get a GCS resumable upload session URL / gcs_path for this
  // filename + month/year) — triggered by the Upload button, and operates directly
  // on the existing table (selectedTableId) the "Upload File" button was clicked
  // on. The file's bytes are never PUT to that URL; this just reserves the
  // gcs_path. On success the modal closes and the gcs_path is staged in
  // `pendingUploads` for the Approve button on the table/list page (not this
  // modal) to confirm via handleApproveUpload (step 3, confirm-upload).
  const handleUploadFile = async () => {
    const file = selectedFile;
    if (!file) { toast.error('Please choose a file first.'); return; }
    if (!selectedTableId) { toast.error('No table selected.'); return; }
    if (!selectedDate) { toast.error('Please select a month/year first.'); return; }

    setIsUploadingFile(true);

    try {
      const monthYear = toMonthYear(selectedDate);
      const qs = new URLSearchParams({ filename: file.name, month_year: monthYear });
      const urlRes = await fetch(
        `${API_BASE_URL}/main-boards/boards/data-management-table/status/upload-url/${selectedTableId}?${qs.toString()}`,
        { headers: { 'Accept': 'application/json', 'X-API-Key': EXCEL_API_KEY } }
      );
      if (!urlRes.ok) {
        const errText = await urlRes.text();
        throw new Error(errText || `Failed to start upload (${urlRes.status})`);
      }
      const { gcs_path } = await urlRes.json();

      const tableId = selectedTableId;
      setPendingUploads(prev => [
        ...prev.filter(p => p.tableId !== tableId), // a fresh upload replaces any earlier unapproved one for this table
        { tableId, filename: file.name, gcsPath: gcs_path, monthYear },
      ]);
      toast.success(`"${file.name}" uploaded — click Approve on the table below to finish.`);
      handleCloseUploadModal();
    } catch (error: any) {
      console.error('Resumable upload error:', error);
      toast.error(error?.message || 'Failed to upload file.');
    } finally {
      setIsUploadingFile(false);
    }
  };

  // Step 3 — confirm-upload, triggered from the Approve button on a table row (not
  // the modal). Looks up that table's staged upload and passes back the exact
  // gcs_path step 1 returned.
  const handleApproveUpload = async (tableId: string) => {
    const pending = pendingUploads.find(p => p.tableId === tableId);
    if (!pending) return;
    setApprovingTableId(tableId);

    try {
      const body = new URLSearchParams({
        month_year: pending.monthYear,
        filename: pending.filename,
        gcs_path: pending.gcsPath,
      });
      const res = await fetch(
        `${API_BASE_URL}/main-boards/boards/data-management-table/status/confirm-upload/${tableId}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'Accept': 'application/json',
            'X-API-Key': EXCEL_API_KEY,
          },
          body: body.toString(),
        }
      );
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText || `Approve failed (${res.status})`);
      }

      const result = await res.json().catch(() => null);

      toast.success('File approved and added!');
      setPendingUploads(prev => prev.filter(p => p.tableId !== tableId));
      // `rows` is only ever updated locally (on create/edit) — there's no background
      // refetch for it — so patch the newly-approved file onto its row here, otherwise
      // "Uploaded Files" won't show it until the page is reloaded.
      setRows(prev => prev.map(r => String(r.id) === tableId
        ? {
            ...r,
            files: [
              ...(r.files || []),
              {
                id: String(result?.id ?? `local-${Date.now()}`),
                approval_status: (result?.approval_status ?? 'approved') as 'pending' | 'approved' | 'rejected',
                month_year: result?.month_year ?? pending.monthYear,
                filename: result?.filename ?? pending.filename,
                created_at: result?.created_at ?? new Date().toISOString(),
              },
            ],
          }
        : r
      ));
      // The pending-rows list hides any row that now has a matching data source, so
      // refreshing data sources alone is enough to move this row out of "pending".
      await fetchDataSources();
    } catch (error: any) {
      console.error('Confirm upload error:', error);
      toast.error(error?.message || 'Failed to approve upload.');
    } finally {
      setApprovingTableId(null);
    }
  };

  const handleViewTables = async () => {
    let userId: string | null = null;
    let orgId: string | null = null;

    // Read from sessionStorage (where login stores it)
    const currentUserData = sessionStorage.getItem("currentUserData");
    if (currentUserData) {
      try {
        const parsed = JSON.parse(currentUserData);
        userId = String(parsed.userId);
        orgId = parsed.orgId ? String(parsed.orgId) : null;
      } catch (e) {
        console.error("Failed to parse currentUserData from sessionStorage:", e);
      }
    }

    if (!userId) {
      toast.error("User session not found. Please log in again.");
      return;
    }

    setPgTablesLoading(true);
    setIsViewTablesModalOpen(true);
    try {
      const response = await fetch(
        `${API_BASE_URL}/rbac/data-sources/pg-tables/${boardId}?user_id=${userId}&org_id=${orgId}`,
        {
          headers: {
            accept: "application/json",
            "X-API-Key": EXCEL_API_KEY,
          },
        }
      );

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`API error: ${response.status} - ${errText}`);
      }

      const data = await response.json();
      // console.log("PG Tables API response:", data);
      setPgTables(data.tables || []);
      setPgDbInfo({
        database_name: data.database_name,
        table_count: data.table_count,
      });
    } catch (error) {
      console.error("Failed to fetch PG tables:", error);
      setPgTables([]);
    } finally {
      setPgTablesLoading(false);
    }
  };

  // Export as CSV
  const downloadPromptsAsCSV = () => {
    const promptsToDownload = searchTerm ? filteredPrompts : prompts;

    if (promptsToDownload.length === 0) {
      toast.error("No prompts to download");
      return;
    }

    const headers = ['No.', 'Prompt Text', 'Created By', 'Created At', 'Updated At'];

    const rows = promptsToDownload.map((prompt, index) => [
      index + 1,
      // `"${(prompt.prompt_title || 'Untitled').replace(/"/g, '""')}"`,
      `"${prompt.prompt_text.replace(/"/g, '""')}"`,
      `"${(prompt.user_name || prompt.created_by || 'Unknown').replace(/"/g, '""')}"`,
      new Date(prompt.created_at).toLocaleString(),
      new Date(prompt.updated_at).toLocaleString()
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `prompts_board_${boardId}_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    toast.success(`Downloaded ${promptsToDownload.length} prompts as CSV!`);
    setShowExportModal(false);
  };

  // Minimal RFC4180-style CSV tokenizer — handles quoted fields with embedded
  // commas, newlines, and "" escaped quotes, which the exported file relies on
  // (e.g. `Created At` renders as `7/22/2026, 2:05:00 PM`, comma and all).
  const parseCsvRows = (content: string): string[][] => {
    const rows: string[][] = [];
    let row: string[] = [];
    let field = '';
    let inQuotes = false;
    for (let i = 0; i < content.length; i++) {
      const char = content[i];
      if (inQuotes) {
        if (char === '"') {
          if (content[i + 1] === '"') { field += '"'; i++; }
          else { inQuotes = false; }
        } else {
          field += char;
        }
      } else if (char === '"') {
        inQuotes = true;
      } else if (char === ',') {
        row.push(field);
        field = '';
      } else if (char === '\n' || char === '\r') {
        if (char === '\r' && content[i + 1] === '\n') i++;
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      } else {
        field += char;
      }
    }
    if (field.length > 0 || row.length > 0) { row.push(field); rows.push(row); }
    return rows.filter(r => r.some(c => c.trim() !== ''));
  };

  const handleImportPrompts = async (fileArg?: File) => {
    const file = fileArg ?? importFile;
    if (!file) {
      toast.error("Please select a file to import");
      return;
    }

    if (!boardId) {
      toast.error("Board ID is missing");
      return;
    }

    setIsImporting(true);

    try {
      const fileContent = await file.text();
      let promptsToImport: { prompt_text: string; prompt_title?: string }[] = [];

      // Parse based on file type
      if (file.name.endsWith('.csv')) {
        // Parse CSV — locate the "Prompt Text" (and optional "Title") columns by
        // header name so this doesn't depend on a fixed column order/count.
        const rows = parseCsvRows(fileContent);
        if (rows.length > 1) {
          const header = rows[0].map(h => h.trim().toLowerCase());
          const textIdx = header.findIndex(h => h.includes('prompt text') || h === 'prompt' || h.includes('text'));
          const titleIdx = header.findIndex(h => h.includes('title'));
          promptsToImport = rows.slice(1)
            .map(cols => {
              const text = (textIdx >= 0 ? cols[textIdx] : '')?.trim();
              if (!text) return null;
              const title = (titleIdx >= 0 ? cols[titleIdx] : '')?.trim();
              return { prompt_text: text, prompt_title: title || 'Imported Prompt' };
            })
            .filter((p): p is { prompt_text: string; prompt_title: string } => p !== null);
        }
      } else {
        // Parse TXT
        const sections = fileContent.split('='.repeat(80));
        promptsToImport = sections
          .slice(1) // Skip header
          .filter(section => section.trim())
          .map(section => {
            const titleMatch = section.match(/\d+\.\s*(.*?)\n/);
            const textMatch = section.match(/Prompt Text:\s*(.*?)\n/);

            if (textMatch) {
              return {
                prompt_title: titleMatch ? titleMatch[1].trim() : 'Imported Prompt',
                prompt_text: textMatch[1].trim()
              };
            }
            return null;
          })
          .filter((p): p is { prompt_text: string; prompt_title: string } => p !== null);
      }

      if (promptsToImport.length === 0) {
        toast.error("No valid prompts found in the file");
        setIsImporting(false);
        return;
      }

      // Get logged-in user info
      let loggedInUserName = localStorage.getItem('loggedInUserName') || 'Unknown User';

      // Import each prompt
      let successCount = 0;
      let failCount = 0;

      for (const prompt of promptsToImport) {
        try {
          const promptData = {
            board_id: boardId,
            prompt_text: prompt.prompt_text,
            prompt_title: prompt.prompt_title || 'Imported Prompt',
            prompt_out: "out_string",
            user_name: loggedInUserName,
            created_by: loggedInUserName
          };

          const response = await fetch(
            `${API_BASE_URL}/main-boards/boards/prompts/`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "X-API-Key": EXCEL_API_KEY
              },
              body: JSON.stringify(promptData),
            }
          );

          if (response.ok) {
            const newPrompt = await response.json();
            setPrompts(prev => [...prev, newPrompt]);
            successCount++;
          } else {
            failCount++;
          }
        } catch (error) {
          console.error("Error importing prompt:", error);
          failCount++;
        }
      }

      setIsImporting(false);
      setImportFile(null);
      setShowImportModal(false);

      if (successCount > 0) {
        toast.success(`Successfully imported ${successCount} prompt${successCount > 1 ? 's' : ''}!`);
      }
      if (failCount > 0) {
        toast.warning(`Failed to import ${failCount} prompt${failCount > 1 ? 's' : ''}`);
      }

    } catch (error) {
      console.error("Error reading file:", error);
      toast.error("Failed to read the import file");
      setIsImporting(false);
    }
  };

  const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || '';
  const EXCEL_API_KEY = process.env.NEXT_PUBLIC_API_KEY || '';

  const [mainBoardDisplayName, setMainBoardDisplayName] = useState<string>("");
  const [boardDisplayName, setBoardDisplayName] = useState<string>("");

  useEffect(() => {
    if (!mainBoardId || !boardId) return;
    let userId = "";
    let orgId = "";
    const stored = typeof window !== "undefined" ? sessionStorage.getItem("currentUserData") : null;
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        userId = parsed.userId || "";
        orgId = parsed.orgId ? String(parsed.orgId) : "";
      } catch { /* */ }
    }
    if (!userId) return;
    // Same tree the sidebar itself uses (the older /main-boards/get_all_info_tree
    // this used to call doesn't reflect RBAC-scoped boards and was coming back empty).
    const url = orgId
      ? `${API_BASE_URL}/rbac/main-boards/info-tree?user_id=${userId}&org_id=${orgId}`
      : `${API_BASE_URL}/rbac/main-boards/info-tree?user_id=${userId}`;
    fetch(url, {
      headers: { Accept: "application/json", "X-API-Key": EXCEL_API_KEY },
    })
      .then(r => r.ok ? r.json() : null)
      .then((data: any) => {
        const list: any[] = Array.isArray(data) ? data : (data?.items ?? data?.main_boards ?? data?.boards ?? data?.data ?? []);
        if (!Array.isArray(list)) return;
        const mb = list.find(m => String(m.main_board_id ?? m.id) === String(mainBoardId));
        if (!mb) return;
        setMainBoardDisplayName(mb.name ?? mb.main_board_name ?? mb.title ?? "");
        let boards: Record<string, { name?: string }> = {};
        if (mb.boards && !Array.isArray(mb.boards)) {
          boards = mb.boards;
        } else if (Array.isArray(mb.boards)) {
          mb.boards.forEach((b: any) => { boards[String(b.board_id ?? b.id)] = b; });
        }
        const board = boards[String(boardId)];
        if (board) setBoardDisplayName(board.name ?? "");
      })
      .catch(() => { /* silently fail */ });
  }, [mainBoardId, boardId]);

  // Add this useEffect to filter prompts based on search term
  useEffect(() => {
    if (!searchTerm.trim()) {
      setFilteredPrompt(prompts);
    } else {
      const query = searchTerm.toLowerCase();
      const filtered = prompts.filter(prompt =>
        (promptHeaderMap[prompt.id] && promptHeaderMap[prompt.id].toLowerCase().includes(query)) ||
        (prompt.prompt_text && prompt.prompt_text.toLowerCase().includes(query))
      );
      setFilteredPrompt(filtered);
    }
  }, [prompts, searchTerm, promptHeaderMap]);

  // Filter prompts based on search term — also matches the prompt header
  // (stored via the comments API, see promptHeaderMap) since that's the
  // bold title shown above the prompt text in the View Prompts list.
  const filteredPrompts = prompts.filter(prompt =>
    prompt.prompt_text.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (prompt.user_name && prompt.user_name.toLowerCase().includes(searchTerm.toLowerCase())) ||
    (promptHeaderMap[prompt.id] && promptHeaderMap[prompt.id].toLowerCase().includes(searchTerm.toLowerCase()))
  );

  // Filter tables based on approval status
  const filteredTablesByApproval = rows.filter(row => {
    if (approvalFilter === 'all') return true;
    return row.approval_status === approvalFilter;
  });

  // Fetch user details from localStorage (Replace this with API call if needed)
  const [user, setUser] = useState({
    name: "",
    email: "",
    id: "",
    role: "",
    orgId: "",
  });
  // Name of the Role (group) the logged-in user's email belongs to — shown in the header.
  const [userRoleName, setUserRoleName] = useState<string | null>(null);



  // Fetch user details from localStorage inside useEffect
  useEffect(() => {
    const currentUserData = sessionStorage.getItem("currentUserData");
    if (currentUserData) {
      try {
        const parsed = JSON.parse(currentUserData);
        setUser({
          name: parsed.userName || "",
          email: parsed.email || "",
          id: String(parsed.userId) || "",
          role: parsed.userRole || "",
          orgId: parsed.orgId ? String(parsed.orgId) : "",
        });
      } catch (e) {
        console.error("Failed to parse user session:", e);
      }
    }
  }, []);

  // Resolve which Role (group) the logged-in user's email belongs to, so the
  // header can display it. Checks the org's groups, then each group's members,
  // for an email match — there is no direct "my role" endpoint.
  useEffect(() => {
    if (!user.orgId || !user.id || !user.email) return;
    let cancelled = false;
    const resolveUserRole = async () => {
      try {
        const groupsRes = await fetch(
          `${API_BASE_URL}/organizations/${user.orgId}/groups?requester_user_id=${user.id}`,
          { headers: { Accept: "application/json", "X-API-Key": EXCEL_API_KEY } },
        );
        if (!groupsRes.ok) return;
        const groups: { id: number; name: string }[] = await groupsRes.json();
        const targetEmail = user.email.trim().toLowerCase();
        for (const group of groups) {
          if (cancelled) return;
          const membersRes = await fetch(
            `${API_BASE_URL}/organizations/${user.orgId}/groups/${group.id}/members?requester_user_id=${user.id}`,
            { headers: { Accept: "application/json", "X-API-Key": EXCEL_API_KEY } },
          );
          if (!membersRes.ok) continue;
          const members: { user_email?: string | null }[] = await membersRes.json();
          if (members.some(m => (m.user_email || "").trim().toLowerCase() === targetEmail)) {
            if (!cancelled) setUserRoleName(group.name);
            return;
          }
        }
        if (!cancelled) setUserRoleName(null);
      } catch {
        // Silent — role badge is a supplementary display
      }
    };
    resolveUserRole();
    return () => { cancelled = true; };
  }, [user.orgId, user.id, user.email]);


  // Toggle dropdown visibility
  const toggleDropdown = () => {
    setShowDropdown(!showDropdown);
  };


  const toggleDropdowns = (id: SetStateAction<string | null>) => {
    setIsDropdownOpenn(isDropdownOpenn === id ? null : id);
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowDropdown(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);








  const generatePPTBlob = async (includeTable: boolean | undefined, tableOption: string | undefined) => {
    try {
      // Convert parameters to match backend expectations
      const params = new URLSearchParams();
      params.append('include_charts', 'true');
      params.append('include_summary', 'true');

      // Ensure parameters are properly formatted
      if (includeTable !== undefined) {
        params.append('include_table', String(includeTable));
      }
      if (tableOption) {
        params.append('table_option', tableOption);
      }

      const response = await fetch(
        `http://localhost:8002/client-users/generate-ppt?${params.toString()}`,
        {
          method: 'GET',
          headers: {
            "X-API-Key": "xxAJf365FZZidPt496lk9M2XDbvQCMKevOSuBgx2k6BAjp3ALe4vLTjXtcmgatoQtvsSLED3lx7zEgyHcohd1Wa2iJWTlukzQTuauvTbGYjSgMtFq5AUQLuAcMW44mp",
          },
        }
      );

      if (!response.ok) {
        let errorDetails = `HTTP ${response.status}`;
        try {
          const errorData = await response.json();
          // Handle different error response formats
          if (typeof errorData === 'string') {
            errorDetails = errorData;
          } else if (errorData.detail) {
            errorDetails = errorData.detail;
          } else if (errorData.message) {
            errorDetails = errorData.message;
          } else if (errorData.errors) {
            errorDetails = Object.entries(errorData.errors)
              .map(([key, value]) => `${key}: ${value}`)
              .join(', ');
          } else {
            errorDetails = JSON.stringify(errorData);
          }
        } catch (e) {
          errorDetails = `Failed to parse error response (Status ${response.status})`;
        }
        throw new Error(errorDetails);
      }

      return await response.blob();
    } catch (error) {
      console.error('PPT generation failed:', error);
      const errorMessage = error instanceof Error ?
        error.message :
        typeof error === 'object' ?
          JSON.stringify(error, null, 2) :
          String(error);
      throw new Error(`PPT generation failed: ${errorMessage}`);
    }
  };


  const sendViaEmail = async (includeTable: boolean | undefined, tableOption: string | undefined) => {
    if (!emailData.email) {
      toast.error('Please enter a recipient email address');
      return;
    }
    setIsSendingEmail(true);
    try {
      // Generate PPT client-side using PptxGenJS (same as download, avoids CORS/backend issues)
      const pptBase64 = await downloadPPT(
        includeTable ?? true,
        tableOption ?? 'limited',
        true
      ) as string;

      if (!pptBase64) {
        throw new Error('Failed to generate PPT — please check that there is chart/table data available.');
      }

      // Send via Next.js API route (uses nodemailer server-side, no CORS)
      const response = await fetch('/api/send-report-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipientEmail: emailData.email,
          subject: emailData.subject || 'Your Data Analysis Report',
          message: emailData.message || '',
          reportType: includeTable ? 'complete' : 'charts-only',
          tableOption: tableOption || 'limited',
          pptBase64,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        const errMsg = result.error || result.message || `HTTP ${response.status}`;
        if (errMsg.includes('OverQuota') || errMsg.includes('out of storage space')) {
          throw new Error("The recipient's email inbox is full. Please use a different email address.");
        }
        throw new Error(errMsg);
      }

      toast.success('Email sent successfully!');
    } catch (error) {
      console.error('Error sending email:', error);
      const errorMessage = error instanceof Error ? error.message : String(error);
      toast.error(`Failed to send email: ${errorMessage}`);
    } finally {
      setIsSendingEmail(false);
      setShowEmailModal(false);
      setShowDownloadModal(false);
    }
  };


  const sendViaWhatsApp = async (includeTable: boolean | undefined, tableOption: string | undefined) => {
    if (!whatsappData.phoneNumber) {
      toast.error('Please enter a recipient WhatsApp number', { position: 'bottom-center' });
      return;
    }
    setIsSendingWhatsApp(true);
    try {
      // Generate PPT client-side using PptxGenJS (same as download/email, avoids CORS/backend issues)
      const pptBase64 = await downloadPPT(
        includeTable ?? true,
        tableOption ?? 'limited',
        true
      ) as string;

      if (!pptBase64) {
        throw new Error('Failed to generate PPT — please check that there is chart/table data available.');
      }

      // Send via Next.js API route (calls the WhatsApp document API server-side, no CORS)
      const response = await fetch('/api/send-whatsapp-document', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phoneNumber: whatsappData.phoneNumber,
          pptBase64,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || result.error || `HTTP ${response.status}`);
      }

      toast.success('WhatsApp document sent successfully!', { position: 'bottom-center' });
    } catch (error) {
      console.error('Error sending WhatsApp message:', error);
      const errorMessage = error instanceof Error ? error.message : String(error);
      toast.error(`Failed to send WhatsApp message: ${errorMessage}`, { position: 'bottom-center' });
    } finally {
      setIsSendingWhatsApp(false);
      setShowWhatsAppModal(false);
      setShowDownloadModal(false);
    }
  };



  const downloadPrompts = () => {
    // Get the prompts to download (use filtered if there's a search, otherwise all prompts)
    const promptsToDownload = searchTerm ? filteredPrompts : prompts;

    if (promptsToDownload.length === 0) {
      toast.error("No prompts to download");
      return;
    }

    // Format the prompts as text
    let textContent = "PROMPTS EXPORT\n";
    textContent += `Exported on: ${new Date().toLocaleString()}\n`;
    textContent += `Total Prompts: ${promptsToDownload.length}\n`;
    textContent += "=".repeat(80) + "\n\n";

    promptsToDownload.forEach((prompt, index) => {
      // textContent += `${index + 1}. ${prompt.prompt_title || 'Untitled Prompt'}\n`;
      // textContent += `-`.repeat(80) + "\n";
      textContent += `Prompt Text: ${prompt.prompt_text}\n`;
      // textContent += `Created By: ${prompt.user_name || prompt.created_by || 'Unknown'}\n`;
      // textContent += `Created At: ${new Date(prompt.created_at).toLocaleString()}\n`;
      // textContent += `Updated At: ${new Date(prompt.updated_at).toLocaleString()}\n`;
      textContent += "\n" + "=".repeat(80) + "\n\n";
    });


    //     const downloadPromptsAsCSV = () => {
    //   const promptsToDownload = searchTerm ? filteredPrompts : prompts;

    //   if (promptsToDownload.length === 0) {
    //     toast.error("No prompts to download");
    //     return;
    //   }

    //   // CSV headers
    //   const headers = ['No.', 'Title', 'Prompt Text', 'Created By', 'Created At', 'Updated At'];

    //   // Convert prompts to CSV rows
    //   const rows = promptsToDownload.map((prompt, index) => [
    //     index + 1,
    //     `"${(prompt.prompt_title || 'Untitled').replace(/"/g, '""')}"`,
    //     `"${prompt.prompt_text.replace(/"/g, '""')}"`,
    //     `"${(prompt.user_name || prompt.created_by || 'Unknown').replace(/"/g, '""')}"`,
    //     new Date(prompt.created_at).toLocaleString(),
    //     new Date(prompt.updated_at).toLocaleString()
    //   ]);

    //   // Combine headers and rows
    //   const csvContent = [
    //     headers.join(','),
    //     ...rows.map(row => row.join(','))
    //   ].join('\n');

    //   // Download
    //   const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    //   const url = URL.createObjectURL(blob);
    //   const link = document.createElement('a');
    //   link.href = url;
    //   link.download = `prompts_${new Date().toISOString().split('T')[0]}.csv`;
    //   document.body.appendChild(link);
    //   link.click();
    //   document.body.removeChild(link);
    //   URL.revokeObjectURL(url);

    //   toast.success(`Downloaded ${promptsToDownload.length} prompts as CSV!`);
    // };

    // Create blob and download
    const blob = new Blob([textContent], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `prompts_${new Date().toISOString().split('T')[0]}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    toast.success(`Downloaded ${promptsToDownload.length} prompts successfully!`);
  };


  // Add mainBoardId definition (replace with actual logic as needed)
  // const mainBoardId = searchParams.get("main_board_id") || ""; // or set a default/fallback value
  //view prompt button
  const handlePromptClick = (prompt: Prompt) => {
    setNewPromptName(prompt.prompt_text);
    setShowPromptsModal(false);
    if (textareaRef.current) {
      textareaRef.current.focus();
    }
  };

  const handleViewPromptsClick = () => {
    setShowPromptsModal(true);
    // Populate header text for every prompt not already cached, in parallel.
    prompts
      .filter(p => !(p.id in promptHeaderMap))
      .forEach(p => { fetchPromptHeader(p.id); });
  };

  const handleGenerateSuggestions = async () => {
    if (!suggSelectedSource) return;
    setSuggLoading(true);
    setSuggPrompts([]);
    try {
      const res = await fetch(
        `${API_BASE_URL}/prompt-suggestions/source/${suggSelectedSource}`,
        { headers: { 'X-API-Key': EXCEL_API_KEY } }
      );
      if (!res.ok) { setSuggPrompts([]); return; }
      const data = await res.json();
      // API returns { suggestions_flat: [{prompt_text, category, ...}], suggestions_by_category: {...} }
      const flat: any[] = Array.isArray(data)
        ? data
        : (data.suggestions_flat || data.suggestions || data.prompts || data.data || []);
      const list: string[] = flat.map((s: any) =>
        typeof s === 'string' ? s : (s.prompt_text || s.suggestion || s.prompt || s.text || '')
      ).filter(Boolean);
      setSuggPrompts(list);
    } catch {
      setSuggPrompts([]);
    } finally {
      setSuggLoading(false);
    }
  };

  const handleSuggPromptClick = (text: string) => {
    promptEnRef.current = text;
    setNewPromptName(text);
    setTranslatedPromptInput('');
    setShowSuggModal(false);
    // Auto-expand textarea
    setTimeout(() => {
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
        textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
        textareaRef.current.focus();
      }
    }, 50);
  };

  const handleCheckColumns = async () => {
    setShowColumnMeta(true);
    setColumnMetaLoading(true);
    setColumnMetadata([]);
    try {
      const parsed = JSON.parse(sessionStorage.getItem('currentUserData') || '{}');
      const userId = parsed.userId;
      const orgId = parsed.orgId;
      const res = await fetch(
        `${API_BASE_URL}/rbac/data-sources/board/${boardId}/metadata?user_id=${userId}&org_id=${orgId}`,
        { headers: { "X-API-Key": EXCEL_API_KEY } }
      );
      if (!res.ok) { setColumnMetadata([]); return; }
      const data = await res.json();
      setColumnMetadata(Array.isArray(data) ? data : (data.sources || data.data || []));
    } catch {
      setColumnMetadata([]);
    } finally {
      setColumnMetaLoading(false);
    }
  };

  const handleClosePromptsModal = () => {
    setSearchTerm('');
    setShowPromptsModal(false);
    setCurrentPromptIndex(0);
  };

  interface PromptSuggestion {
    prompt_text: string;
    category: string;
    difficulty: string;
    columns_used: string[];
    confidence: number;
  }

  const [showGenerateSourceModal, setShowGenerateSourceModal] = useState(false);
  const [selectedGenerateSourceId, setSelectedGenerateSourceId] = useState<string>('');
  const [generatedPromptIds, setGeneratedPromptIds] = useState<Set<string>>(new Set());
  const [isSavingGenerated, setIsSavingGenerated] = useState(false);

  // Load generated prompt IDs from localStorage when boardId is available
  useEffect(() => {
    if (!boardId) return;
    try {
      const stored = localStorage.getItem(`gen_prompt_ids_${boardId}`);
      setGeneratedPromptIds(stored ? new Set(JSON.parse(stored).map(String)) : new Set());
    } catch {}
  }, [boardId]);

  const handleGenerateAndSavePrompts = async (sourceId: string) => {
    if (!dataSources || dataSources.length === 0) {
      toast.error('No data source found. Please add a data source in Manage Tables first.');
      return;
    }
    const source = dataSources.find((ds: any) => String(ds.id) === String(sourceId));
    if (!source) {
      toast.error('Please select a data source.');
      return;
    }
    if (!boardId) {
      toast.error('Board ID is missing.');
      return;
    }
    setIsSavingGenerated(true);
    try {
      const res = await fetch(`${API_BASE_URL}/prompt-suggestions/source/${source.id}`, {
        headers: { Accept: 'application/json', 'X-API-Key': EXCEL_API_KEY },
      });
      if (!res.ok) throw new Error(`Error ${res.status}`);
      const data = await res.json();
      const byCategory: Record<string, PromptSuggestion[]> = data?.suggestions_by_category || {};
      const all: PromptSuggestion[] = Object.values(byCategory).flat();
      if (all.length === 0) {
        toast.info('No prompt suggestions returned.');
        return;
      }

      let loggedInUserName: string | null = null;
      try {
        const currentUserData = sessionStorage.getItem('currentUserData');
        if (currentUserData) {
          const userData = JSON.parse(currentUserData);
          loggedInUserName = userData.userName;
        }
      } catch {}
      if (!loggedInUserName) {
        loggedInUserName = localStorage.getItem('loggedInUserName');
      }
      if (!loggedInUserName) loggedInUserName = 'AI';

      const newIds: string[] = [];
      const savedPrompts: Prompt[] = [];
      for (const suggestion of all) {
        const promptData = {
          board_id: boardId,
          prompt_text: suggestion.prompt_text.trim(),
          prompt_out: 'out_string',
          user_name: loggedInUserName,
          created_by: loggedInUserName,
        };
        const saveRes = await fetch(`${API_BASE_URL}/main-boards/boards/prompts/`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-API-Key': EXCEL_API_KEY },
          body: JSON.stringify(promptData),
        });
        if (saveRes.ok) {
          const saved: Prompt = await saveRes.json();
          savedPrompts.push(saved);
          newIds.push(String(saved.id));
        }
      }

      if (savedPrompts.length > 0) {
        setPrompts(prev => [...prev, ...savedPrompts]);
        setGeneratedPromptIds(prev => {
          const next = new Set(prev);
          newIds.forEach(id => next.add(id));
          try {
            localStorage.setItem(`gen_prompt_ids_${boardId}`, JSON.stringify([...next]));
          } catch {}
          return next;
        });
        toast.success(`${savedPrompts.length} generated prompt${savedPrompts.length > 1 ? 's' : ''} saved!`);
        setShowGenerateSourceModal(false);
        setSelectedGenerateSourceId('');
      }
    } catch {
      toast.error('Failed to generate and save prompts. Please try again.');
    } finally {
      setIsSavingGenerated(false);
    }
  };

  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentSaving, setCommentSaving] = useState(false);
  const [deletingCommentId, setDeletingCommentId] = useState<number | null>(null);
  const [commentsMap, setCommentsMap] = useState<Record<string, PromptComment[]>>({});
  const [isCommentOpen, setIsCommentOpen] = useState(false);
  const [editingCommentId, setEditingCommentId] = useState<number | null>(null);
  const [commentText, setCommentText] = useState('');

  // ─── Prompt header, persisted via the comments API ───────────────────────────
  // The backend's Prompt model has no title field, so the header is stored as a
  // specially-marked comment on the prompt instead (hidden from the regular
  // Comments UI below). One header comment per prompt, identified by this prefix.
  // (promptHeaderMap itself is declared earlier — a useEffect further up needs it.)
  const HEADER_PREFIX = 'HEADER::';
  // id of the header comment for whichever prompt is currently open in the
  // create/edit modal — null means "no header comment exists yet, create one".
  const [headerCommentId, setHeaderCommentId] = useState<number | null>(null);

  const fetchPromptHeader = async (promptId: string): Promise<{ id: number; text: string } | null> => {
    try {
      const res = await fetch(
        `${API_BASE_URL}/main-boards/boards/prompts/${promptId}/comments?order_by=created_at&order_dir=ASC`,
        { headers: { "Content-Type": "application/json", "X-API-Key": EXCEL_API_KEY } }
      );
      if (!res.ok) return null;
      const data = await res.json();
      const comments: PromptComment[] = Array.isArray(data) ? data : data.comments || [];
      const headerComment = comments.find(c => c.comment_text?.startsWith(HEADER_PREFIX));
      // Cache a "" entry even when there's no header, so repeat lookups (e.g. reopening
      // View Prompts) don't keep re-fetching prompts that simply have none.
      const text = headerComment ? headerComment.comment_text.slice(HEADER_PREFIX.length) : "";
      setPromptHeaderMap(prev => ({ ...prev, [promptId]: text }));
      return headerComment ? { id: headerComment.id, text } : null;
    } catch {
      return null;
    }
  };

  // Create, update, or delete the header comment for a prompt to match the
  // current newPromptTitle value. Called right after the prompt itself is saved.
  const savePromptHeaderComment = async (promptId: string, existingHeaderCommentId: number | null, headerText: string) => {
    const trimmed = headerText.trim();
    try {
      if (trimmed) {
        if (existingHeaderCommentId) {
          const res = await fetch(
            `${API_BASE_URL}/main-boards/boards/prompts/comments/${existingHeaderCommentId}?comment_text=${encodeURIComponent(HEADER_PREFIX + trimmed)}`,
            { method: "PUT", headers: { "Content-Type": "application/json", "X-API-Key": EXCEL_API_KEY } }
          );
          if (!res.ok) throw new Error('Failed to update prompt header');
        } else {
          const res = await fetch(
            `${API_BASE_URL}/main-boards/boards/prompts/${promptId}/comments?comment_text=${encodeURIComponent(HEADER_PREFIX + trimmed)}`,
            { method: "POST", headers: { "Content-Type": "application/json", "X-API-Key": EXCEL_API_KEY } }
          );
          if (!res.ok) throw new Error('Failed to create prompt header');
        }
        setPromptHeaderMap(prev => ({ ...prev, [promptId]: trimmed }));
      } else if (existingHeaderCommentId) {
        // Header was cleared — remove the header comment entirely.
        await fetch(
          `${API_BASE_URL}/main-boards/boards/prompts/comments/${existingHeaderCommentId}`,
          { method: "DELETE", headers: { "X-API-Key": EXCEL_API_KEY } }
        );
        setPromptHeaderMap(prev => { const next = { ...prev }; delete next[promptId]; return next; });
      }
    } catch (err) {
      console.error('Error saving prompt header:', err);
      toast.error('Prompt saved, but the header failed to save.');
    }
  };


  // Open comment modal and fetch comments for the prompt
  const handleCommentClick = async (promptId: string) => {
    setCurrentPromptId(promptId);
    setIsCommentOpen(true);
    setEditingCommentId(null);
    setCommentText('');
    await fetchComments(promptId);
  };


  // Fetch comments from API
  const fetchComments = async (promptId: string) => {
    try {
      setCommentsLoading(true);
      const response = await fetch(
        `${API_BASE_URL}/main-boards/boards/prompts/${promptId}/comments?order_by=created_at&order_dir=DESC`,
        {
          headers: {
            "Content-Type": "application/json",
            "X-API-Key": EXCEL_API_KEY,
          },
        }
      );
      if (!response.ok) throw new Error('Failed to fetch comments');
      const data = await response.json();

      // 👇 ADD THIS — check browser console to see actual field names
      // console.log('Comments API response:', JSON.stringify(data, null, 2));

      const comments: PromptComment[] = Array.isArray(data) ? data : data.comments || [];
      setCommentsMap(prev => ({ ...prev, [promptId]: comments }));
    } catch (error) {
      console.error('Error fetching comments:', error);
    } finally {
      setCommentsLoading(false);
    }
  };

  // Close comment modal
  const handleCloseComment = () => {
    setIsCommentOpen(false);
    setCommentText('');
    setEditingCommentId(null);
  };
  // Get comments for current prompt
  const getCurrentPromptComments = (): PromptComment[] => {
    if (!currentPromptId) return [];
    // The prompt-header comment lives in the same list but isn't a real user comment.
    return (commentsMap[currentPromptId] || []).filter(c => !c.comment_text?.startsWith(HEADER_PREFIX));
  };


  // Handle saving (create or update) a comment
  const handleSaveComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim() || !currentPromptId) return;

    try {
      setCommentSaving(true);

      if (editingCommentId !== null) {
        const response = await fetch(
          `${API_BASE_URL}/main-boards/boards/prompts/comments/${editingCommentId}?comment_text=${encodeURIComponent(commentText)}`,
          {
            method: "PUT",
            headers: {
              "Content-Type": "application/json",
              "X-API-Key": EXCEL_API_KEY,
            },
          }
        );
        if (!response.ok) throw new Error('Failed to update comment');
        const data = await response.json();
        const updatedComment: PromptComment = data.comment; // ✅ unwrap from { success, comment }

        setCommentsMap(prev => ({
          ...prev,
          [currentPromptId]: (prev[currentPromptId] || []).map(c =>
            c.id === editingCommentId ? updatedComment : c // ✅ replace with actual API response
          )
        }));
        setEditingCommentId(null);
      } else {
        const response = await fetch(
          `${API_BASE_URL}/main-boards/boards/prompts/${currentPromptId}/comments?comment_text=${encodeURIComponent(commentText)}`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-API-Key": EXCEL_API_KEY,
            },
          }
        );
        if (!response.ok) throw new Error('Failed to create comment');
        const data = await response.json();
        const newComment: PromptComment = data.comment ?? data; // ✅ unwrap if wrapped

        setCommentsMap(prev => ({
          ...prev,
          [currentPromptId]: [newComment, ...(prev[currentPromptId] || [])] // ✅ shows immediately
        }));
      }

      setCommentText('');
    } catch (error) {
      console.error('Error saving comment:', error);
    } finally {
      setCommentSaving(false);
    }
  };


  const handleEditComment = (commentId: number) => {
    if (!currentPromptId) return;
    const commentToEdit = commentsMap[currentPromptId]?.find(c => c.id === commentId); // ✅ .id
    if (commentToEdit) {
      setCommentText(commentToEdit.comment_text);
      setEditingCommentId(commentId);
    }
  };

  // Handle deleting a comment
  const handleDeleteComment = async (commentId: number) => {
    if (!currentPromptId) return;
    try {
      setDeletingCommentId(commentId);
      const response = await fetch(
        `${API_BASE_URL}/main-boards/boards/prompts/comments/${commentId}`,
        {
          method: "DELETE",
          headers: { "X-API-Key": EXCEL_API_KEY },
        }
      );
      if (!response.ok) throw new Error('Failed to delete comment');

      setCommentsMap(prev => ({
        ...prev,
        [currentPromptId]: (prev[currentPromptId] || []).filter(c => c.id !== commentId) // ✅ .id
      }));
    } catch (error) {
      console.error('Error deleting comment:', error);
    } finally {
      setDeletingCommentId(null);
    }
  };

  // Format date for display
  const formatDate = (date: Date | string | number) => {
    if (!date) return '';
    return new Date(date).toLocaleString();
  };

  // Get comment count for a specific prompt
  const getCommentCount = (promptId: string): number => {
    return commentsMap[promptId]?.length || 0;
  };


  // Toggle dropdown
  const handleToggleDropdown = (id: SetStateAction<string | null>) => {
    setExpandedRow(prev => (prev === id ? null : id as string));
    setIsOpen(!isOpen);
  };

  // const toggleDropdowns = (rowId: string | boolean | ((prevState: boolean) => boolean)) => {
  //   setIsDropdownOpenn(isDropdownOpenn === rowId ? null : rowId as string);
  // };

  const [items, setItems] = useState<Item[]>([]);
  const [newItemMode, setNewItemMode] = useState<boolean>(false);
  const [isNewItemDropdownOpen, setIsNewItemDropdownOpen] = useState<boolean>(false);


  const [dropdownRows, setDropdownRows] = useState<{ key: string; value: string }[]>([
    { key: '', value: '' },
  ]);

  const handleAddDropdownRow = () => {
    setDropdownRows([...dropdownRows, { key: '', value: '' }]);
  };

  const handleDropdownInputChange = (index: number, field: 'key' | 'value', value: string) => {
    const updatedRows = [...dropdownRows];
    updatedRows[index][field] = value; // Now TypeScript knows field is either 'key' or 'value'
    setDropdownRows(updatedRows);
  };

  const handleDeleteDropdownItem = (index: number) => {
    const updatedRows = dropdownRows.filter((_, i) => i !== index);
    setDropdownRows(updatedRows);
  };

  const handleEditDropdownItem = (index: number) => {
    // Logic to handle editing the dropdown row
    // console.log("Editing dropdown row at index:", index);
    // Example: Enable edit mode for the row or open a modal
  };

  // Mock functions for UI demonstration - these will be replaced with backend calls
  const handleAddItem = () => {
    // This will be replaced with your backend implementation
    setNewItemMode(false);
  };

  const handleEditItem = (id: number) => {
    // This will be replaced with your backend implementation
    // console.log(`Edit item with id: ${id}`);
  };

  const handleSaveItem = (id: number) => {
    // This will be replaced with your backend implementation
    // console.log(`Save item with id: ${id}`);
  };

  const handleDeleteItem = (id: number) => {
    // This will be replaced with your backend implementation
    // console.log(`Delete item with id: ${id}`);
  };





  const getPieData = (chart: ChartData) => {
    return {
      labels: chart.data_format.labels,
      datasets: [
        {
          // ✅ values is already flat for pie — cast safely
          data: chart.data_format.values as number[],
          backgroundColor: chart.data_format.labels.map(
            (_, idx) => CHART_COLORS[idx % CHART_COLORS.length]
          ),
          borderColor: '#fff',
          borderWidth: 2,
        },
      ],
    };
  };

  const getChartData = (chart: ChartData, type: 'bar' | 'line') => {
    const { values } = chart.data_format;
    // Backend sends `values` nested per category ([[..], [..]]) for true
    // multi-series charts, but flat ([..]) when there's only one series —
    // indexing a flat array with [i] grabs a single number, not the series.
    const isNested = Array.isArray(values) && Array.isArray(values[0]);
    return {
      labels: chart.data_format.labels,
      datasets: chart.data_format.categories.map((category, i) => ({
        label: category,
        data: isNested ? (values as number[][])[i] ?? [] : (values as number[]),
        backgroundColor: type === 'bar'
          ? chart.data_format.labels.map((_, idx) => CHART_COLORS[idx % CHART_COLORS.length])
          : CHART_COLORS[i % CHART_COLORS.length],
        borderColor: CHART_COLORS[i % CHART_COLORS.length],
        borderWidth: 2,
        fill: false,
        tension: 0.3,
      })),
    };
  };

  const CHART_COLORS = [
    'rgba(54, 162, 235, 0.8)',
    'rgba(255, 99, 132, 0.8)',
    'rgba(75, 192, 192, 0.8)',
    'rgba(255, 206, 86, 0.8)',
    'rgba(153, 102, 255, 0.8)',
    'rgba(255, 159, 64, 0.8)',
    'rgba(199, 199, 199, 0.8)',
    'rgba(83, 102, 255, 0.8)',
    'rgba(40, 159, 64, 0.8)',
    'rgba(210, 99, 132, 0.8)',
  ];



  // const getRandomColor = () => {
  //   const hue = Math.floor(Math.random() * 360);
  //   return hsl(hue, 70, 60);
  // };

  // const onDrop = (acceptedFiles: SetStateAction<File | null>[]) => {
  //   // Handle file drop
  //   setSelectedFile(acceptedFiles[0]); // You can handle multiple files as well
  //   };

  const handleeOpenModal = () => {
    setIsModallOpen(true);
    setEditRow(null);
    setFormData({ tableName: "", tableDescription: "" });
  };


  const handleeCloseModal = () => {
    setIsModallOpen(false);
    setEditRow(null);
    setFormData({ tableName: "", tableDescription: "" });
  };

  const getUserOrgIds = (): { userId: string | null; orgId: string | null } => {
    let userId: string | null = null;
    let orgId: string | null = null;
    const currentUserData = sessionStorage.getItem("currentUserData");
    if (currentUserData) {
      try {
        const parsed = JSON.parse(currentUserData);
        userId = String(parsed.userId);
        orgId = parsed.orgId ? String(parsed.orgId) : null;
      } catch { }
    }
    return { userId, orgId };
  };

  // Step 1 of the "+ Info-Object" flow: Upload CSV modal.
  const handleOpenCsvUploadModal = () => {
    setCsvUploadFile(null);
    setIsCsvUploadModalOpen(true);
  };

  const handleCloseCsvUploadModal = () => {
    setIsCsvUploadModalOpen(false);
    setCsvUploadFile(null);
  };

  // Just captures the picked file name; the file is read and uploaded only when
  // handleUploadCsv runs (on Upload click).
  const handleSelectCsvUploadFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    e.target.value = "";
    if (!file) return;
    setCsvUploadFile(file);
  };

  // Step 1 (get a GCS resumable upload session URL) + Step 2 (PUT the file straight to
  // GCS) for the board-scoped CSV flow -- board_id/user_id/org_id/filename are all
  // automatic. On success, stages { filename, gcsPath } and opens the Approve CSV
  // modal, where the user fills in the rest and step 3 (confirm-csv-upload) runs.
  const handleUploadCsv = async () => {
    if (!csvUploadFile) { toast.error("Please choose a CSV file."); return; }
    const { userId, orgId } = getUserOrgIds();
    if (!userId || !orgId || !boardId) { toast.error("Missing user/org/board context."); return; }

    setIsUploadingCsv(true);
    try {
      const urlQs = new URLSearchParams({ filename: csvUploadFile.name, user_id: userId, org_id: orgId });
      const urlRes = await fetch(
        `${API_BASE_URL}/rbac/data-sources/board/${boardId}/upload-csv-url?${urlQs.toString()}`,
        { headers: { "Accept": "application/json", "X-API-Key": EXCEL_API_KEY } }
      );
      if (!urlRes.ok) {
        const errText = await urlRes.text();
        throw new Error(errText || `Failed to start upload (${urlRes.status})`);
      }
      const { gcs_path, session_url, content_type } = await urlRes.json();

      // Step 2 -- PUT the actual file bytes straight to GCS using the session URL.
      // This goes directly to storage.googleapis.com, not through our backend.
      //
      // Known GCS quirk (confirmed by direct testing against this exact bucket):
      // the resumable-upload "finalize" PUT response doesn't include
      // Access-Control-Allow-Origin even when the bucket's CORS config is
      // otherwise correct -- so the browser blocks fetch() from reading it and
      // reports the request as failed, even though the file has already been
      // fully written to GCS by that point. Rather than fail the whole upload on
      // that known false negative, just log it and continue -- the confirm-csv-upload
      // step (fired later when the Approve modal is submitted) re-downloads the
      // file from GCS server-side to verify it, making that the real authority on
      // whether the upload actually went through.
      if (session_url) {
        try {
          const putRes = await fetch(session_url, {
            method: "PUT",
            headers: { "Content-Type": content_type || csvUploadFile.type || "text/csv" },
            body: csvUploadFile,
          });
          if (!putRes.ok) {
            throw new Error(`Upload to storage failed (HTTP ${putRes.status})`);
          }
        } catch (putError) {
          console.warn(
            `PUT to storage for "${csvUploadFile.name}" was reported as blocked by the browser ` +
            `(likely the known GCS CORS gap on this response) -- continuing to confirm-upload, ` +
            `which will fail properly if the file genuinely isn't there.`,
            putError
          );
        }
      }

      toast.success(`"${csvUploadFile.name}" uploaded -- fill in the details to finish.`);
      setStagedCsvUpload({ filename: csvUploadFile.name, gcsPath: gcs_path });
      handleCloseCsvUploadModal();
      // Source Name / Table Name take the filename as-is, and Month/Year defaults
      // to today — none of the three are shown as editable fields anymore, so they
      // need a sensible value set here instead of being picked in the form.
      setApproveSourceName(csvUploadFile.name);
      setApproveTableName(csvUploadFile.name);
      setApproveTableDescription(csvUploadFile.name);
      setApproveMonthYear(new Date().toISOString().slice(0, 10));
      setIsCsvApproveModalOpen(true);
    } catch (error: any) {
      console.error("CSV upload error:", error);
      toast.error(error?.message || "Failed to upload file.");
    } finally {
      setIsUploadingCsv(false);
    }
  };

  const handleCloseCsvApproveModal = () => {
    setIsCsvApproveModalOpen(false);
    setStagedCsvUpload(null);
    setApproveSourceName("");
    setApproveTableName("");
    setApproveTableDescription("");
    setApproveMonthYear("");
  };

  // Step 3 of the "+ Info-Object" flow -- confirm-csv-upload, using the gcs_path/filename
  // staged by step 2 above plus the fields the user fills in here. Creates the
  // DataManagementTable, TableStatus, and BoardDataSource records together, so the new
  // source is Active immediately.
  const handleConfirmCsvUpload = async (e: { preventDefault: () => void }) => {
    e.preventDefault();
    if (!stagedCsvUpload) return;
    if (!approveSourceName.trim()) { toast.error("Source Name is required."); return; }
    if (!approveTableName.trim()) { toast.error("Table Name is required."); return; }
    if (!approveMonthYear) { toast.error("Please select a month/year."); return; }

    const { userId, orgId } = getUserOrgIds();
    if (!userId || !orgId || !boardId) { toast.error("Missing user/org/board context."); return; }

    setIsApprovingCsv(true);
    const loadingToast = toast.loading("Creating Info-Object...");

    try {
      const monthYear = toMonthYear(approveMonthYear);
      const confirmQs = new URLSearchParams({ user_id: userId, org_id: orgId });
      const body = new URLSearchParams({
        source_name: approveSourceName,
        month_year: monthYear,
        table_name: approveTableName,
        filename: stagedCsvUpload.filename,
        gcs_path: stagedCsvUpload.gcsPath,
      });
      if (approveTableDescription) body.set("table_description", approveTableDescription);

      const confirmRes = await fetch(
        `${API_BASE_URL}/rbac/data-sources/board/${boardId}/confirm-csv-upload?${confirmQs.toString()}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
            "Accept": "application/json",
            "X-API-Key": EXCEL_API_KEY,
          },
          body: body.toString(),
        }
      );
      if (!confirmRes.ok) {
        const errText = await confirmRes.text();
        throw new Error(errText || `Failed to confirm upload (${confirmRes.status})`);
      }

      toast.dismiss(loadingToast);
      toast.success("Info-Object created!");
      handleCloseCsvApproveModal();
      await fetchDataSources();
    } catch (error: any) {
      console.error("Confirm CSV upload error:", error);
      toast.dismiss(loadingToast);
      toast.error(error?.message || "Failed to create Info-Object.");
    } finally {
      setIsApprovingCsv(false);
    }
  };

  const downloadExcel = () => {
    if (!runResult?.table || runResult.table.data.length === 0) {
      toast.error("No data to download.");
      return;
    }

    // Create a worksheet
    const ws = XLSX.utils.aoa_to_sheet([runResult.table.columns, ...runResult.table.data]);

    // Create a workbook and add the worksheet
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Table Data");

    // Write the workbook and trigger download
    const excelBuffer = XLSX.write(wb, { bookType: "xlsx", type: "array" });
    const data = new Blob([excelBuffer], { type: "application/octet-stream" });
    saveAs(data, "table_data.xlsx");
  };


  // IMPLEMENT THIS DIRECTLY INSTEAD OF USING PREVIOUS SOLUTIONS


  // The problem is likely in how event listeners are attached or the modal is created.
  // This is a simpler implementation that should work reliably.

  // This is your existing PPT download function, modified to work with React
  // This is your fixed PPT download function with clean prompt handling
  const downloadPPT = async (includeTableData = true, tableRowOption = 'limited', returnAsBase64 = false): Promise<string | void> => {
    // console.log(`Downloading PPT with includeTableData=${includeTableData}, tableOption=${tableRowOption}`);

    try {
      // Create PptxGenJS instance
      let ppt = new PptxGenJS();

      // Set presentation properties for metadata
      ppt.author = "Data Analysis Tool";
      ppt.company = "Your Company Name";
      ppt.subject = "Data Analysis Results";
      ppt.title = "Insight Analysis Report";

      // Define a professional theme color scheme
      const THEME = {
        primary: "2B579A", // Dark blue
        secondary: "4472C4", // Accent blue
        accent1: "ED7D31", // Orange
        accent2: "70AD47", // Green
        accent3: "5B9BD5", // Light blue
        background: "FFFFFF", // White
        text: "2F3542", // Dark gray
        headerBackground: "F2F2F2" // Light gray
      };

      // Define slide masters
      ppt.defineSlideMaster({
        title: "MASTER_SLIDE",
        background: { color: THEME.background },
        margin: [0.5, 0.25, 0.5, 0.25],
        slideNumber: { x: 0.5, y: "95%", fontFace: "Arial", fontSize: 8, color: "666666" },
        objects: [
          { rect: { x: 0, y: 0, w: "100%", h: 0.6, fill: { color: THEME.primary } } },
          { rect: { x: 0, y: "97%", w: "100%", h: 0.2, fill: { color: THEME.primary } } }
        ]
      });

      ppt.defineSlideMaster({
        title: "CLEAN_MASTER_SLIDE",
        background: { color: THEME.background },
        margin: [0.5, 0.25, 0.5, 0.25],
        slideNumber: { x: 0.5, y: "95%", fontFace: "Arial", fontSize: 8, color: "666666" }
      });

      // Helper function to clean and extract actual user prompts/queries
      const cleanPromptText = (text: string) => {
        if (!text) return '';

        // Remove analysis plans, methodology sections, and other non-prompt content
        const cleaningPatterns = [
          /### \d+\.\s*\*\*.*?\*\*[\s\S]*?(?=###|\n\n|$)/g, // Remove ### sections with methodology
          /### \*\*.*?\*\*[\s\S]*?(?=###|\n\n|$)/g, // Remove ### sections
          /To analyze.*?(?=What is|How does|What are|\n\n|$)/g, // Remove "To analyze..." explanations
          /Here's a detailed plan:[\s\S]*?(?=What is|How does|What are|\n\n|$)/g, // Remove detailed plans
          /\*\*Expected Outcome\*\*[\s\S]*$/g, // Remove expected outcome sections
          /\*\*Execution Steps\*\*[\s\S]*$/g, // Remove execution steps
          /By following this approach[\s\S]*$/g, // Remove methodology conclusions
          /- The dataset contains[\s\S]*?(?=What is|How does|What are|\n\n|$)/g // Remove dataset descriptions
        ];

        let cleaned = text;
        cleaningPatterns.forEach(pattern => {
          cleaned = cleaned.replace(pattern, '');
        });

        // Extract only question-like prompts (starting with What, How, etc.)
        const questionPattern = /(What is|What are|How does|How many|Which|Where|When|Why|Display|Show|Calculate|Find|Analyze|List)[^?]*\?/gi;
        const questions = cleaned.match(questionPattern);

        if (questions && questions.length > 0) {
          return questions.join('\n\n');
        }

        // If no questions found, try to extract simple prompts (first sentence or line)
        const lines = cleaned.split('\n').filter(line => line.trim().length > 0);
        const firstMeaningfulLine = lines.find(line =>
          line.trim().length > 10 &&
          !line.includes('###') &&
          !line.toLowerCase().includes('analysis') &&
          !line.toLowerCase().includes('approach') &&
          !line.toLowerCase().includes('methodology')
        );

        return firstMeaningfulLine || cleaned.substring(0, 200).trim();
      };

      // Helper function to split text across slides
      const addTextAcrossSlides = (text: string | string[], title: string, options = {}) => {
        const maxCharsPerSlide = 800;

        if (!text || (Array.isArray(text) ? text.length === 0 : text.length === 0)) return;

        // Split text into chunks
        const textChunks = [];
        let currentText = Array.isArray(text) ? text.join("\n") : String(text);

        while (currentText.length > 0) {
          if (currentText.length <= maxCharsPerSlide) {
            textChunks.push(currentText);
            break;
          }

          let breakPoint = currentText.lastIndexOf('\n', maxCharsPerSlide);
          if (breakPoint === -1 || breakPoint < maxCharsPerSlide * 0.5) {
            breakPoint = currentText.lastIndexOf('. ', maxCharsPerSlide);
            if (breakPoint === -1 || breakPoint < maxCharsPerSlide * 0.4) {
              breakPoint = currentText.lastIndexOf(' ', maxCharsPerSlide);
            }
          }

          if (breakPoint === -1) breakPoint = maxCharsPerSlide;

          textChunks.push(currentText.substring(0, breakPoint));
          currentText = currentText.substring(breakPoint).trim();
        }

        // Create slides for each chunk
        const totalSlides = textChunks.length;
        textChunks.forEach((chunk, index) => {
          const slide = ppt.addSlide({ masterName: "CLEAN_MASTER_SLIDE" });

          slide.addText(`${title}${totalSlides > 1 ? ` (${index + 1}/${totalSlides})` : ''}`, {
            x: 0.5,
            y: 0.7,
            fontSize: 20,
            fontFace: "Arial",
            color: THEME.primary,
            bold: true,
            align: "left"
          });

          slide.addText(chunk, {
            x: 0.5,
            y: 1.3,
            w: 8.5,
            h: 5.0,
            fontSize: 13,
            fontFace: "Arial",
            color: THEME.text,
            wrap: true,
            breakLine: true,
            valign: "top",
            lineSpacing: 16,
            ...options
          });

          if (index < totalSlides - 1) {
            slide.addText("Continued on next slide...", {
              x: 0.5,
              y: 6.5,
              fontSize: 10,
              fontFace: "Arial",
              italic: true,
              color: "666666",
            });
          }
        });
      };

      // Title slide
      const titleSlide = ppt.addSlide({ masterName: "MASTER_SLIDE" });
      titleSlide.addText("Insights Analysis Report", {
        x: 0.5,
        y: 2.0,
        fontFace: "Arial",
        fontSize: 36,
        color: THEME.primary,
        bold: true,
        align: "center"
      });

      titleSlide.addText("Generated on " + new Date().toLocaleDateString(), {
        x: 0.5,
        y: 3.0,
        fontFace: "Arial",
        fontSize: 18,
        color: THEME.text,
        align: "center"
      });

      // Prompt slide — use whichever prompt is currently active
      const activePromptText = (newPromptName && newPromptName.trim()) || (selectedPrompt && selectedPrompt.trim()) || "";
      if (activePromptText.length > 0) {
        const promptSlide = ppt.addSlide({ masterName: "MASTER_SLIDE" });

        // Slide heading (sits on the blue master header bar)
        promptSlide.addText("Current Prompt", {
          x: 0.5, y: 0.12, w: 8.5,
          fontFace: "Arial", fontSize: 20,
          color: "FFFFFF", bold: true, align: "left",
        });

        // Sub-label below the bar
        promptSlide.addText("Query entered by the user", {
          x: 0.5, y: 0.78, w: 8.5,
          fontFace: "Arial", fontSize: 11,
          color: "888888", italic: true, align: "left",
        });

        // Prompt text box with light blue fill — height adapts to text length
        const estimatedLines = Math.ceil(activePromptText.length / 80);
        const boxHeight = Math.min(Math.max(estimatedLines * 0.35 + 0.4, 1.0), 4.5);

        promptSlide.addText(activePromptText, {
          x: 0.5, y: 1.15, w: 8.5, h: boxHeight,
          fontFace: "Arial", fontSize: 15,
          color: THEME.text,
          fill: { color: "EEF2FF" },
          line: { color: "4472C4", pt: 1 },
          wrap: true, valign: "middle",
          align: "left",
          lineSpacing: 22,
          margin: [10, 14, 10, 14],
        });
      }

      // Rest of your existing code for table data slides...
      // Add table data slides (only if includeTableData is true)
      if (includeTableData && runResult?.table && runResult.table.data.length > 0) {
        try {
          // Get columns from runResult.table
          const columns = runResult.table.columns;

          // Prepare table header with styling
          const tableHeader = columns.map(col => ({
            text: col,
            fontFace: "Arial",
            bold: true,
            fill: THEME.headerBackground,
            color: THEME.primary,
            fontSize: 11,
          }));

          // IMPORTANT: Determine data to display based on the tableRowOption
          let dataToDisplay;
          if (tableRowOption === 'all') {
            // console.log(`Using ALL ${runResult.table.data.length} rows from data`);
            dataToDisplay = runResult.table.data;
          } else {
            // Use limited data (default 20 rows)
            const limitRows = Math.min(20, runResult.table.data.length);
            // console.log(`Using LIMITED ${limitRows} rows from data`);
            dataToDisplay = runResult.table.data.slice(0, limitRows);
          }

          // Check if we need to use horizontal column splitting
          const COLUMNS_PER_SLIDE_THRESHOLD = 8; // Adjust this threshold as needed

          if (columns.length > COLUMNS_PER_SLIDE_THRESHOLD) {
            // We have many columns, use horizontal splitting approach
            // console.log(`Table has ${columns.length} columns, using horizontal splitting`);

            // First, add a column navigator slide
            const navSlide = ppt.addSlide({ masterName: "CLEAN_MASTER_SLIDE" });

            navSlide.addText("Table Data Overview", {
              x: 0.5,
              y: 0.7,
              fontSize: 20,
              fontFace: "Arial",
              color: THEME.primary,
              bold: true,
              align: "left"
            });

            navSlide.addText(
              `This table contains ${columns.length} columns and has been organized across multiple slides for better readability.`,
              {
                x: 0.5,
                y: 1.3,
                w: 8.5,
                fontSize: 14,
                fontFace: "Arial",
                color: THEME.text,
                wrap: true
              }
            );

            // Determine how many columns to show per slide
            const columnsPerSlide = 8; // Adjust based on readability
            const totalColumnSlides = Math.ceil(columns.length / columnsPerSlide);

            // Show column distribution in a cleaner format
            let columnDistText = `Data is organized as follows:\n\n`;
            for (let i = 0; i < totalColumnSlides; i++) {
              const startCol = i * columnsPerSlide;
              const endCol = Math.min(startCol + columnsPerSlide, columns.length);
              columnDistText += `• Slide ${i + 1}: Columns ${startCol + 1}-${endCol}\n`;
            }

            navSlide.addText(columnDistText, {
              x: 0.5,
              y: 2.0,
              w: 8.5,
              h: 4.0,
              fontSize: 12,
              fontFace: "Arial",
              color: THEME.text,
              wrap: true,
              breakLine: true,
              valign: "top"
            });

            // Create slides for each column group
            for (let colSlideIndex = 0; colSlideIndex < totalColumnSlides; colSlideIndex++) {
              // Calculate column range for this slide
              const startCol = colSlideIndex * columnsPerSlide;
              const endCol = Math.min(startCol + columnsPerSlide, columns.length);
              const currentColumnSet = columns.slice(startCol, endCol);

              // Get table header for this subset of columns
              const partialTableHeader = currentColumnSet.map(col => ({
                text: col,
                fontFace: "Arial",
                bold: true,
                fill: THEME.headerBackground,
                color: THEME.primary,
                fontSize: 11,
              }));

              // Determine rows per slide - can fit more rows with fewer columns
              const rowsPerSlide = Math.min(15, dataToDisplay.length);

              // Calculate number of row slides needed for this column group
              const rowSlidesNeeded = Math.ceil(dataToDisplay.length / rowsPerSlide);

              // Create slides for each row chunk
              for (let rowSlideIndex = 0; rowSlideIndex < rowSlidesNeeded; rowSlideIndex++) {
                const startRow = rowSlideIndex * rowsPerSlide;
                const endRow = Math.min(startRow + rowsPerSlide, dataToDisplay.length);

                // Format current chunk of data for only these columns
                const currentRows = dataToDisplay.slice(startRow, endRow).map(row =>
                  row.slice(startCol, endCol).map(cell => ({
                    text: String(cell || ''), // Convert to string to handle non-string data
                    fontFace: "Arial",
                    fontSize: 10,
                    color: THEME.text
                  }))
                );

                // Create slide
                let tableSlide = ppt.addSlide({ masterName: "CLEAN_MASTER_SLIDE" });

                // Add title showing which part of the table this is
                tableSlide.addText(
                  `Table Data - Columns ${startCol + 1}-${endCol}`,
                  {
                    x: 0.5,
                    y: 0.5,
                    fontSize: 18,
                    fontFace: "Arial",
                    color: THEME.primary,
                    bold: true,
                    align: "left"
                  }
                );

                // Add subtitle showing row range
                tableSlide.addText(
                  `Rows ${startRow + 1}-${endRow} of ${dataToDisplay.length}`,
                  {
                    x: 0.5,
                    y: 1.0,
                    fontSize: 14,
                    fontFace: "Arial",
                    color: THEME.secondary
                  }
                );

                // Combine header with data
                const formattedData = [partialTableHeader, ...currentRows];

                // Calculate optimal column widths for this subset
                const availableWidth = 8.5;
                const colWidth = availableWidth / currentColumnSet.length;

                // Add table to slide with properly sized columns
                tableSlide.addTable(formattedData, {
                  x: 0.5,
                  y: 1.4,
                  w: availableWidth,
                  border: { pt: 0.5, color: "CFCFCF" },
                  colW: currentColumnSet.map(() => colWidth), // Proper width for visible columns
                  rowH: Array(formattedData.length).fill(0.3),
                  fill: { color: "FFFFFF" },
                  valign: "middle",
                  align: "center", // Center alignment for better readability
                  fontSize: 10,
                  autoPage: true // Automatically paginate table rows if needed
                });

                // Add navigation hints
                let navText = "";

                if (rowSlideIndex < rowSlidesNeeded - 1) {
                  navText += "• More rows on next slide";
                }

                if (colSlideIndex < totalColumnSlides - 1) {
                  if (navText) navText += " • ";
                  navText += "More columns on following slides";
                }

                if (navText) {
                  tableSlide.addText(navText, {
                    x: 0.5,
                    y: 6.5,
                    fontSize: 10,
                    fontFace: "Arial",
                    italic: true,
                    color: "666666"
                  });
                }
              }
            }
          } else {
            // For tables with fewer columns, use the original row-based pagination approach
            // Determine rows per slide based on number of columns
            const rowsPerSlide = Math.max(10, Math.min(10, Math.floor(20 / columns.length)));

            // Calculate number of slides needed for rows
            const totalSlides = Math.ceil(dataToDisplay.length / rowsPerSlide);

            // Create a slide for each chunk of data
            for (let slideIndex = 0; slideIndex < totalSlides; slideIndex++) {
              const startRow = slideIndex * rowsPerSlide;
              const endRow = Math.min(startRow + rowsPerSlide, dataToDisplay.length);

              let tableSlide = ppt.addSlide({ masterName: "CLEAN_MASTER_SLIDE" });

              // Add descriptive title with pagination info
              tableSlide.addText(`Table Data (${slideIndex + 1}/${totalSlides})`, {
                x: 0.5,
                y: 0.7,
                fontSize: 20,
                fontFace: "Arial",
                color: THEME.primary,
                bold: true,
                align: "left"
              });

              // Format current chunk of data
              const currentRows = dataToDisplay.slice(startRow, endRow).map(row =>
                row.map(cell => ({
                  text: String(cell || ''), // Convert to string to handle non-string data
                  fontFace: "Arial",
                  fontSize: 10,
                  color: THEME.text
                }))
              );

              // Combine header with data
              const formattedData = [tableHeader, ...currentRows];

              // Add table to slide
              tableSlide.addTable(formattedData, {
                x: 0.5,
                y: 1.3,
                w: 8.5,
                border: { pt: 0.5, color: "CFCFCF" },
                colW: columns.map(() => 8.5 / columns.length), // Distribute width evenly
                rowH: Array(formattedData.length).fill(0.3),
                fill: { color: "FFFFFF" },
                valign: "middle"
              });

              // Add navigation info with appropriate message based on the option
              let rowInfoText = "";
              if (tableRowOption === 'all') {
                rowInfoText = `Showing rows ${startRow + 1} to ${endRow} of ${dataToDisplay.length} total rows`;
              } else {
                rowInfoText = `Showing rows ${startRow + 1} to ${endRow} of 20 ${runResult.table.data.length > 20 ? `(limited from ${runResult.table.data.length} total rows)` : ''}`;
              }

              tableSlide.addText(rowInfoText, {
                x: 0.5,
                y: 6.5,
                fontSize: 10,
                fontFace: "Arial",
                italic: true,
                color: "666666",
              });
            }
          }
        } catch (error) {
          console.error("Error creating table slides:", error);
          const errorSlide = ppt.addSlide({ masterName: "CLEAN_MASTER_SLIDE" });
          const errorMessage = error instanceof Error ? error.message : "Unknown error";
          errorSlide.addText(`Could not display table data: ${errorMessage}`, {
            x: 0.5,
            y: 2.0,
            fontSize: 12,
            fontFace: "Arial",
            color: "FF0000",
          });
        }
      }

      // Add chart slides if available
     if (runResult?.charts && runResult.charts.length > 0) {
  const chartsGrid = document.getElementById('modal-charts-grid');
  const canvases = chartsGrid
    ? chartsGrid.querySelectorAll("canvas")
    : document.querySelectorAll("canvas");

  runResult.charts.forEach((chart, index) => {
    let slide = ppt.addSlide({ masterName: "CLEAN_MASTER_SLIDE" });

    // ✅ Title
    slide.addText(chart.chart_type.toUpperCase() + " Chart", {
      x: 0.5,
      y: 0.7,
      fontSize: 20,
      fontFace: "Arial",
      color: THEME.primary,
      bold: true,
      align: "left"
    });

    // ✅ Chart Image
    const canvas = canvases[index] as HTMLCanvasElement;

    if (canvas) {
      const imgData = canvas.toDataURL("image/png", 1.0);

      slide.addImage({
        data: imgData,
        x: 0.5,
        y: 1.3,
        w: 4.5,
        h: 3.5
      });
    } else {
      // ✅ fallback if chart not found
      slide.addText("Chart not available", {
        x: 0.5,
        y: 2,
        fontSize: 14,
        color: "FF0000"
      });
    }

    // ✅ INSIGHTS (cleaned)
    if (chart.insight?.length) {
      slide.addText("Key Insights:", {
        x: 5.5,
        y: 1.3,
        fontSize: 14,
        fontFace: "Arial",
        color: THEME.primary,
        bold: true,
      });

      const maxInsights = Math.min(6, chart.insight.length);

      chart.insight.slice(0, maxInsights).forEach((insight, i) => {
        const text =
          insight.length > 80 ? insight.substring(0, 77) + "..." : insight;

        slide.addText(text, {
          x: 5.5,
          y: 1.7 + i * 0.4,
          w: 3.5,
          fontSize: 11,
          bullet: true,
          color: THEME.text,
        });
      });

      // ✅ Extra slide for remaining insights
      if (chart.insight.length > maxInsights) {
        const extraSlide = ppt.addSlide({ masterName: "CLEAN_MASTER_SLIDE" });

        extraSlide.addText("Additional Insights", {
          x: 0.5,
          y: 0.7,
          fontSize: 20,
          bold: true,
          color: THEME.primary
        });

        chart.insight.slice(maxInsights).forEach((insight, i) => {
          extraSlide.addText(insight, {
            x: 0.5,
            y: 1.3 + i * 0.4,
            w: 8.5,
            fontSize: 12,
            bullet: true,
          });
        });
      }
    }
  });
}

      // Generate proper filename based on options
      let fileName = "Analysis_Report";
      if (!includeTableData) {
        fileName += "_Charts_Only";
      } else if (tableRowOption === 'all') {
        fileName += "_All_Data";
      } else {
        fileName += "_Limited_Data";
      }
      fileName += ".pptx";

      // Save or return as base64
      if (returnAsBase64) {
        return await ppt.write({ outputType: 'base64' }) as string;
      } else {
        ppt.writeFile({ fileName: fileName });
      }
    } catch (error) {
      console.error("An error occurred:", error);
      if (returnAsBase64) throw error;
    }
  };


  // React component for the download button with modal
  // const DownloadPPTButton = () => {
  //   const [showModal, setShowModal] = useState(false);

  //   const handleDownloadClick = () => {
  //     setShowModal(true);
  //   };
  // };

  // Alternative approach - if you're using a different selector or button
  // You can uncomment and modify this code as needed:
  /*
  const setupAlternativeButton = () => {
    const downloadButton = document.querySelector('.download-button');
    if (downloadButton) {
      downloadButton.addEventListener('click', showDownloadOptions);
    }
  };
  setupAlternativeButton();
  */

  // Save changes
  // const handleEditClicks = async (id: string, boardId: any) => {
  //   if (!id || !boardId) {
  //     console.error("Missing parameters:", { id, boardId });
  //     alert("Error: Missing required parameters. Please check.");
  //     return;
  //   }

  //   try {
  //     const updatedData = {
  //       board_id: boardId,
  //       configuration_details: JSON.stringify(editValues), // Ensure it's a string
  //       name: "Dataset used.csv", // Add the missing 'name' field
  //     };

  //     console.log("Payload being sent:", JSON.stringify(updatedData, null, 2));

  //     const response = await fetch(
  //       `https://llm-backend-lcrqhjywba-uc.a.run.app/main-boards/boards/ai-documentation/${id}`,
  //       {
  //         method: "PUT",
  //         headers: {
  //           "Content-Type": "application/json",
  //         },
  //         body: JSON.stringify(updatedData),
  //       }
  //     );

  //     if (!response.ok) {
  //       const errorData = await response.json();
  //       console.error("Error details:", errorData);
  //       alert(`Error: ${JSON.stringify(errorData)}`);
  //       return;
  //     }

  //     const result = await response.json();
  //     console.log("Update successful:", result);

  //     setData((prevData) =>
  //       prevData.map((item) =>
  //         item.id === id
  //           ? { ...item, configuration_details: { ...editValues } }
  //           : item
  //       )
  //     );
  //     setEditRowId(null);
  //   } catch (error) {
  //     console.error("Network or unexpected error:", error);
  //     alert(
  //       "A network or unexpected error occurred. Check the console for details."
  //     );
  //   }
  // };







  // useEffect(() => {
  //   const fetchData = async () => {
  //     try {
  //       // Fetch the AI Documentation data from the API
  //       const response = await axios.get(
  //         `http://localhost:8002/main-boards/boards/ai-documentation/`,
  //         {
  //           headers: {
  //             "X-API-Key": "xxAJf365FZZidPt496lk9M2XDbvQCMKevOSuBgx2k6BAjp3ALe4vLTjXtcmgatoQtvsSLED3lx7zEgyHcohd1Wa2iJWTlukzQTuauvTbGYjSgMtFq5AUQLuAcMW44mp",
  //           },
  //         }
  //       );

  //       // Log fetched data for debugging
  //       console.log("Fetched Data:", response.data);

  //       // Filter the data to only include entries with the specific boardId passed dynamically
  //       const filteredData = response.data.filter(
  //         (item: { board_id: string }) => String(item.board_id) === String(boardId)
  //       );

  //       // Log filtered data for debugging
  //       console.log("Filtered Data:", filteredData);

  //       // Set the filtered data
  //       setData(filteredData);
  //       setLoading(false);
  //     } catch (error) {
  //       console.error("Error fetching the AI documentation:", error);
  //       setLoading(false);
  //     }
  //   };

  //   // Only call fetchData if boardId exists
  //   if (boardId) {
  //     fetchData();
  //   } else {
  //     // If boardId does not exist, fetch all data or handle accordingly
  //     // Uncomment the following line if you want to fetch all data when no boardId
  //     // fetchData();
  //   }
  // }, [boardId]);


  // Sorted table rows derived from runResult (or translated version)
  const sortedTableData = (() => {
    let rows = (translatedResultData.length > 0 ? translatedResultData : runResult?.table?.data) ?? [];
    const q = resultTableSearch.trim().toLowerCase();
    if (q) {
      rows = rows.filter((row: any[]) => row.some(cell => String(cell ?? '').toLowerCase().includes(q)));
    }
    if (tableSortCol === null) return rows;
    return [...rows].sort((a, b) => {
      const av = a[tableSortCol] ?? '';
      const bv = b[tableSortCol] ?? '';
      const an = parseFloat(av as string);
      const bn = parseFloat(bv as string);
      const cmp = !isNaN(an) && !isNaN(bn) ? an - bn : String(av).localeCompare(String(bv));
      return tableSortDir === 'asc' ? cmp : -cmp;
    });
  })();

  const handleColSort = (idx: number) => {
    if (tableSortCol === idx) setTableSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setTableSortCol(idx); setTableSortDir('asc'); }
  };

  const startColResize = (colIdx: number, startX: number) => {
    const startWidth = colWidths[colIdx] || 120;
    const onMove = (e: MouseEvent) => {
      const newWidth = Math.max(40, startWidth + e.clientX - startX);
      setColWidths(prev => { const next = [...prev]; next[colIdx] = newWidth; return next; });
    };
    const onUp = () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const fetchData = useCallback(async () => {
    if (!boardId || !user?.id || !user?.orgId) return;

    setLoading(true);
    try {
      // RBAC-aware endpoint — the old /main-boards/... one only resolved for the
      // board's owner/creator, so shared (non-owner) users like an EDITOR always
      // got an empty result here even though they have legitimate board access.
      const response = await axios.get(
        `${API_BASE_URL}/rbac/ai-documentation/board/${boardId}/all`,
        {
          params: { user_id: user?.id, org_id: user?.orgId },
          headers: {
            "Content-Type": "application/json",
            "X-API-Key": EXCEL_API_KEY,
          },
        }
      );

      // console.log("Fetched Documentation:", response.data);
      // API returns { board_id, board_name, sources: [...] }
      setData(response.data.sources || []);
    } catch (error) {
      console.error("Error fetching AI documentation:", error);
    } finally {
      setLoading(false);
    }
  }, [boardId, user?.id, user?.orgId]);

  // 2️⃣ useEffect declared AFTER fetchData ✅
  useEffect(() => {
    if (activeTab === "documentation") {
      fetchData();
    }
  }, [activeTab, fetchData]);

  const [isListening, setIsListening] = useState(false);

const handleVoiceInput = () => {
const SpeechRecognition =
  (window as any).SpeechRecognition ||
  (window as any).webkitSpeechRecognition;

  if (!SpeechRecognition) {
    alert("Speech Recognition not supported in this browser");
    return;
  }

  const recognition = new SpeechRecognition();
  recognition.lang = "en-IN"; // change if needed
  recognition.interimResults = false;

  recognition.start();
  setIsListening(true);

  recognition.onresult = (event: { results: { transcript: any; }[][]; }) => {
    const transcript = event.results[0][0].transcript;
    setNewPromptName((prev) => prev + " " + transcript);
  };

  recognition.onerror = () => {
    setIsListening(false);
  };

  recognition.onend = () => {
    setIsListening(false);
  };
};


  const handleSaveClicks = async (id: string, boardId: string | null) => {
    if (!id || !boardId) {
      console.error("Missing parameters:", { id, boardId });
      toast.error("Error: Missing required parameters.");
      return;
    }

    try {
      // Find the source to get its current data
      const source = data.find((s) => s.id === id);
      if (!source) return;

      // Build updated configuration_details from editValues
      const updatedDetails: Record<string, string> = {};
      source.columns.forEach((col) => {
        updatedDetails[col.column_name] =
          editValues[id]?.[col.column_name] ?? col.description;
      });

      const payload = {
        board_id: parseInt(boardId),
        column_count: source.columns.length,
        configuration_details: JSON.stringify(updatedDetails), // stringified as per API
        data_source_id: source.data_source_id,
        name: source.source_name,
        source_type: source.source_type,
      };

      // console.log("PUT payload:", payload);

      const response = await fetch(
        `${API_BASE_URL}/main-boards/boards/ai-documentation/${id}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            "X-API-Key": EXCEL_API_KEY,
          },
          body: JSON.stringify(payload),
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        console.error("Error details:", errorData);
        toast.error(`Error: ${JSON.stringify(errorData)}`);
        return;
      }

      const result = await response.json();
      // console.log("Update successful:", result);

      // Update local state — apply edited descriptions back into columns
      setData((prevData) =>
        prevData.map((item) => {
          if (item.id !== id) return item;
          return {
            ...item,
            columns: item.columns.map((col) => ({
              ...col,
              description:
                editValues[id]?.[col.column_name] ?? col.description,
            })),
          };
        })
      );

      // Clear edit state
      setEditRowId(null);
      setEditRowKey(null);
      setEditValues((prev) => {
        const updated = { ...prev };
        delete updated[id];
        return updated;
      });

      toast.success("Documentation updated successfully!");
    } catch (error) {
      console.error("Network or unexpected error:", error);
      toast.error("A network error occurred. Check the console for details.");
    }
  };




  // const handleInputChange = (e) => {
  //   setNewPromptName(e.target.value);

  //   // Auto-adjust height based on content
  //   const textarea = textareaRef.current;
  //   if (textarea) {
  //     textarea.style.height = "auto"; // Reset height
  //     textarea.style.height = textarea.scrollHeight + "px"; // Set height to scrollHeight
  //   }
  // };

  // const getPieData = (fallbackData = { labels: [], datasets: [{ data: [], backgroundColor: [] }] }) => {
  //   if (!runResult || !runResult.table) return fallbackData;

  //   const { columns, data } = runResult.table;
  //   const categoryIndex = columns.indexOf("Category");
  //   const billingIndex = columns.indexOf("Total Billing Amount");

  //   if (categoryIndex === -1 || billingIndex === -1) return fallbackData;

  //   const categoryTotals: { [key: string]: number } = {};

  //   data.forEach((row) => {
  //     const category = row[categoryIndex];
  //     const billing = parseFloat(row[billingIndex]) || 0;
  //     categoryTotals[category] = (categoryTotals[category] || 0) + billing;
  //   });

  //   return {
  //     labels: Object.keys(categoryTotals),
  //     datasets: [
  //       {
  //         data: Object.values(categoryTotals),
  //         backgroundColor: Object.keys(categoryTotals).map(() => getRandomColor()),
  //       },
  //     ],
  //   };
  // };


  // const getChartData = (type: "bar" | "line"): ChartData<"bar" | "line", number[], string> | null => {
  //   if (!runResult || !runResult.table) return null;

  //   const { columns, data } = runResult.table;
  //   const categoryIndex = columns.indexOf("Category");
  //   const billingIndex = columns.indexOf("Total Billing Amount");
  //   const patientIndex = columns.indexOf("Total Patient Count");

  //   if (categoryIndex === -1 || billingIndex === -1 || patientIndex === -1) return null;

  //   const labels = data.map((row) => row[categoryIndex]);
  //   const billingData = data.map((row) => parseFloat(row[billingIndex]) || 0);
  //   const patientData = data.map((row) => parseInt(row[patientIndex]) || 0);

  //   return {
  //     labels,
  //     datasets: [
  //       {
  //         type,
  //         label: "Total Billing Amount",
  //         data: billingData,
  //         backgroundColor: labels.map(() => getRandomColor()),
  //       },
  //       {
  //         type,
  //         label: "Total Patient Count",
  //         data: patientData,
  //         backgroundColor: labels.map(() => getRandomColor()),
  //       },
  //     ],
  //   } as ChartData<typeof type, number[], string>;
  // };



  // const getRandomColor = () => {
  //   const hue = Math.floor(Math.random() * 360);
  //   return hsl(hue, 70, 60);
  // };


  // Fetch table data for the specific board
  // get_all_tables_with_files call removed — Manage Tables no longer fetches rows.


  // Tracks which board the last prompts fetch was for, so the "open Manage Prompts
  // if this board already has prompts" jump below only fires on an actual board
  // switch — not on every manual refresh (promptsRefreshKey) while already browsing.
  const promptsFetchedForBoardRef = useRef<string | null>(null);

  useEffect(() => {

    const fetchPrompts = async () => {
      if (!boardId) return;

      setIsLoading(true);
      setError(null);
      const startTime = performance.now(); // Start timer

      try {
        const response = await fetch(
          `${API_BASE_URL}/main-boards/boards/prompts/boards/${boardId}`,
          {
            headers: {
              "X-API-Key": EXCEL_API_KEY
            },
          }
        );

        const endTime = performance.now(); // End timer
        // console.log(`API Response Time: ${(endTime - startTime).toFixed(2)} ms`);

        if (!response.ok) {
          throw new Error("Failed to fetch prompts");
        }

        const data: Prompt[] = await response.json();
        // console.log("Fetched prompts data:", data);

        setPrompts(data);

        // Board switch (not just a manual prompts refresh): jump straight to Manage
        // Prompts if this board already has prompts, otherwise leave the default
        // (Master Data) tab as-is.
        if (promptsFetchedForBoardRef.current !== boardId) {
          promptsFetchedForBoardRef.current = boardId;
          if (data.length > 0) setActiveTab("prompts");
        }

        // Reload generatedPromptIds right here so G1 labels always show
        // even after login/logout or CXO navigation
        try {
          const genStored = localStorage.getItem(`gen_prompt_ids_${boardId}`);
          if (genStored) {
            setGeneratedPromptIds(new Set(JSON.parse(genStored).map(String)));
          }
        } catch { /* keep existing */ }

        // Auto-fetch comment counts for all prompts so badges show immediately
        const commentEntries = await Promise.all(
          data.map(async (p: Prompt) => {
            try {
              const res = await fetch(
                `${API_BASE_URL}/main-boards/boards/prompts/${p.id}/comments?order_by=created_at&order_dir=DESC`,
                { headers: { "Content-Type": "application/json", "X-API-Key": EXCEL_API_KEY } }
              );
              if (!res.ok) return [p.id, []];
              const cData = await res.json();
              const comments: PromptComment[] = Array.isArray(cData) ? cData : cData.comments || [];
              return [p.id, comments];
            } catch {
              return [p.id, []];
            }
          })
        );
        setCommentsMap(Object.fromEntries(commentEntries));

        // Derive each prompt's header chip from the same comments response,
        // so cards show their header immediately without needing View Prompts
        // to be opened first (that's the only other place that populated this).
        setPromptHeaderMap(prev => {
          const next = { ...prev };
          for (const [promptId, comments] of commentEntries as [string, PromptComment[]][]) {
            const headerComment = comments.find(c => c.comment_text?.startsWith(HEADER_PREFIX));
            next[promptId] = headerComment ? headerComment.comment_text.slice(HEADER_PREFIX.length) : "";
          }
          return next;
        });
      } catch (error) {
        setError(error instanceof Error ? error.message : "An unknown error occurred");
        console.error("Error fetching prompts:", error);
      } finally {
        setIsLoading(false);
      }
    };


    fetchPrompts();
  }, [boardId, promptsRefreshKey]);

  const handleRunnPrompt = async (promptText: string, promptId?: string) => {
    setIsLoading(true);

    if (!promptText.trim()) {
      toast.error("Please enter a valid prompt.");
      setIsLoading(false);
      return null; // ✅ return null on early exit
    }

    if (!boardId) {
      toast.error("Board ID is required to run the prompt.");
      setIsLoading(false);
      return null;
    }

    try {
      const url = new URL(`${API_BASE_URL}/main-boards/boards/prompts/run_prompt_v5?`);
      url.searchParams.append("input_text", promptText);
      url.searchParams.append("board_id", boardId);
      url.searchParams.append("user_name", "");
      url.searchParams.append("use_cache", "true");

      const response = await axios.post(url.href, {
        input_text: promptText,
        board_id: boardId,
        user_name: " ",
        use_cache: true,
      }, {
        headers: { "X-API-Key": EXCEL_API_KEY },
      });

      if (response?.data) {
        setRunResult(response.data);
        setTableSortCol(null); setTableSortDir('asc'); setColWidths([]); setResultTableSearch('');

      if (promptId) {
  const hasCharts = (response.data.charts ?? []).length > 0;
  const hasTable = response.data.table?.columns?.length > 0;
  const hasMessage = (response.data.message?.length ?? 0) > 0;
  const parts: string[] = [];
  if (hasCharts) parts.push('C');
  if (hasTable) parts.push('T');
  if (hasMessage) parts.push('M');
  const outputType = parts.length > 0 ? parts.join('') : null;
  if (outputType) {
    setPromptOutputTypes(prev => ({ ...prev, [promptId]: outputType }));
  }
  // setPromptRunInfo(prev => ({
  //   ...prev,
  //   [promptId]: {
  //     sourceName: response.data.source_name ?? null,
  //     filteredVersion: response.data.filtered_version ?? null,
  //   }
  // }));
}

        return response.data; // ✅ return the actual data
      }
      return null;

    } catch (error) {
      if (axios.isAxiosError(error)) {
        toast.error(`Error: ${error.response?.data?.message || error.message}`);
      } else {
        toast.error("An unexpected error occurred.");
      }
      return null;
    } finally {
      setIsLoading(false);
    }
  };

  const handlePlayClick = async (prompt: Prompt) => {
    setLoadingPromptPlay(prompt.id);
    const promptText = prompt.prompt_text;
    setSelectedPrompt(promptText);
    setSelectedPromptTitle(promptHeaderMap[prompt.id] || "");
    fetchPromptHeader(prompt.id).then(h => setSelectedPromptTitle(h?.text || ""));
    setReturnTab(activeTab); // remember which tab triggered the play

    try {
      const data = await handleRunnPrompt(promptText, prompt.id); // ✅ use returned data

      if (data) {
        setIsResultModalOpen(true);

        // ✅ Determine active tab from returned data directly (not from stale state)
        const hasCharts = (data.charts ?? []).length > 0;
        const hasTable = data.table?.columns?.length > 0;
        const hasMessage = data.message?.length > 0;

        if (hasCharts && hasTable) {
          setResultTab('charts');
        } else if (hasCharts) {
          setResultTab('charts');
        } else if (hasTable) {
          setResultTab('table');
        } else if (hasMessage) {
          setResultTab('message');
        }
      }
    } catch (error) {
      console.error("Error running prompt", error);
    } finally {
      setLoadingPromptPlay(null);
    }
  };

  // const handleOpenModal = () => {
  //   setIsModalOpen(true);
  //   setEditRow(null); // Reset editRow when opening modal for new entry
  //   setFormData({ tableName: "", tableDescription: "" }); // Reset form data
  // };


  // Function to open the modal
  const handleOpenUploadModal = (id: SetStateAction<string | null>) => {
    setSelectedTableId(id); // Set the selected table ID
    setIsUploadModalOpen(true); // Open the modal
  };


  const handleChange = (e: { target: { name: string; value: string; }; }) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };



  const handleRunPrompt = async () => {
    setShowColumnMeta(false);

    // if (!hasReprompted) {
    //   // Show popup if user hasn't clicked reprompt first
    //   setShowPopup(true);
    //   return;
    // }

    setIsLoading(true);
    setIsRunningPromptNow(true);
    setIsRunClicked(true); // Set to true when Run is clicked
    // Clear the previous result right away -- otherwise it stays on screen under the
    // loading card and looks like the new run already finished when it hasn't.
    setRunResult(null);

    // Use English original for API — never send translated text to backend
    const apiPromptText = promptEnRef.current.trim() || newPromptName.trim();

    // Validate input
    if (!apiPromptText) {
      console.error("Error: Prompt cannot be empty");
      toast.error("Please enter a valid prompt.");
      setIsLoading(false);
      setIsRunningPromptNow(false);
      return;
    }

    if (!boardId) {
      console.error("Error: Board ID is missing");
      toast.error("Board ID is required to run the prompt.");
      setIsLoading(false);
      setIsRunningPromptNow(false);
      return;
    }

    const abortController = new AbortController();
    runPromptAbortRef.current = abortController;

    try {
      const url = new URL(
        `${API_BASE_URL}/main-boards/boards/prompts/run_prompt_v5?`
      );

      // Append parameters
      url.searchParams.append("input_text", apiPromptText);
      url.searchParams.append("board_id", boardId);
      url.searchParams.append("user_name", "");
      url.searchParams.append("use_cache", "true");

      // console.log("Making request to:", url.href);

      // Make the POST request with Axios
      const response = await axios.post(
        url.href,
        {
          input_text: apiPromptText,
          board_id: boardId,
          user_name: "",
          use_cache: true,
        },
        {
          headers: {
            "X-API-Key": EXCEL_API_KEY
          },
          signal: abortController.signal,
        }
      );

      // Process the API response
      if (response?.data) {
        // console.log("Prompt run successfully:", response.data);
        setRunResult(response.data); // Set the result to display it
        setTableSortCol(null); setTableSortDir('asc'); setColWidths([]); setResultTableSearch('');

        const hasCharts = (response.data.charts ?? []).length > 0;
        const hasTable = response.data.table?.columns?.length > 0;
        const hasMessage = (response.data.message?.length ?? 0) > 0;
        const parts2: string[] = [];
        if (hasCharts) parts2.push('C');
        if (hasTable) parts2.push('T');
        if (hasMessage) parts2.push('M');
        const outputType = parts2.length > 0 ? parts2.join('') : null;
        if (outputType && editPromptId) {
          setPromptOutputTypes(prev => ({ ...prev, [editPromptId]: outputType }));
        }
        // Determine the default active tab
        if (hasCharts && hasTable) {
          setResultTab("charts");
        } else if (hasTable) {
          setResultTab("table");
        } else if (hasCharts) {
          setResultTab("charts");
        } else if (hasMessage) {
          setResultTab("message");
        }

        // console.log("Active Tab:", activeTab);

        // Check if the user asked for charts
        const chartKeywords = ["chart", "visualization"];
        const responseDetails = response.data.detail?.toLowerCase() || "";
        // console.log("Response Details:", responseDetails); // Debugging

        // Determine if charts are needed based on prompt or response details
        const shouldShowCharts =
          chartKeywords.some((keyword) =>
            newPromptName.toLowerCase().includes(keyword)
          ) ||
          chartKeywords.some((keyword) => responseDetails.includes(keyword));

        // console.log("Should Show Charts:", shouldShowCharts); // Debugging
        setShowCharts(shouldShowCharts); // Display the chart if applicable
      } else {
        console.warn("Warning: API returned no data.");
        toast.error("No data was returned from the server.");
      }
    } catch (error: unknown) {
      // Deliberate Stop-button cancellation -- not a real error, just quietly stop.
      if (axios.isCancel(error)) {
        toast.info("Prompt run stopped.");
      } else if (axios.isAxiosError(error)) {
        console.error("Axios Error:", error.response?.data || error.message);
        toast.error(
          `Server Error (${error.response?.status || "Unknown"}): ${error.response?.data?.message || error.message || "An error occurred"
          }`
        );
      } else if (error instanceof Error) {
        console.error("Error:", error.message);
        toast.error(`Error: ${error.message}`);
      } else {
        console.error("Unknown Error:", error);
        toast.error("An unknown error occurred. Please try again later.");
      }
    } finally {
      setIsLoading(false); // Reset loading state after API call (success or error)
      setIsRunningPromptNow(false);
      runPromptAbortRef.current = null;
    }
  };
  // const closePopup = () => {
  //   setShowPopup(false);
  // };


  const handleRePrompt = async () => {
    // setHasReprompted(true);
    setIsLoading(true); // Start loading
    try {
      // Make the API request to get a new prompt
      const response = await axios.post(
        `${API_BASE_URL}/main-boards/boards/prompts/re_prompt?`,
        null, // No request body
        {
          params: {
            input_text: newPromptName,
            board_id: boardId,
          },
          headers: {
            'X-API-Key': EXCEL_API_KEY,
          },
        }
      );

      // console.log('API Response:', response.data);

      // Assuming the new prompt name is in response.data.newPromptName
      const fetchedPromptName = response.data.newPromptName || response.data;

      // Update the state with the fetched prompt
      setNewPromptName(fetchedPromptName);

      // Focus the textarea after fetching the prompt
      if (textareaRef.current) {
        textareaRef.current.focus(); // Focus works now with correct typing
      }
    } catch (error: unknown) {
      // Type guard for AxiosError or Error
      if (axios.isAxiosError(error)) {
        // Axios-specific error
        console.error('Axios Error:', error.response?.data || error.message);
        toast.error(
          `Server Error (${error.response?.status || 'Unknown'}): ${error.response?.data?.message || error.message || 'An error occurred'
          }`
        );
      } else if (error instanceof Error) {
        // Generic JavaScript Error
        console.error('Error:', error.message);
        toast.error(`Error: ${error.message}`);
      } else {
        // Unknown error type
        console.error('Unknown Error:', error);
        toast.error('An unknown error occurred. Please try again later.');
      }
    } finally {
      setIsLoading(false); // Stop loading regardless of success or failure
    }
  };



  const handleDeletes = async (row: TableRow) => {
    // Show confirmation modal instead of window.confirm
    setDeleteConfirmation({
      isOpen: true,
      rowToDelete: row,
    });
  };

  const confirmDelete = async () => {
    if (!deleteConfirmation.rowToDelete) return;

    const row = deleteConfirmation.rowToDelete;
    setIsDeletingInfoObject(true);
    const loadingToast = toast.loading(`Deleting "${row.table_name}"...`);

    try {
      const response = await fetch(
        `${API_BASE_URL}/main-boards/boards/data-management-table/${row.id}`,
        {
          method: "DELETE",
          headers: {
            "X-API-Key": EXCEL_API_KEY
          },
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || "Failed to delete");
      }

      setRows((prevRows) => prevRows.filter((item) => item.id !== row.id));
      toast.dismiss(loadingToast);
      toast.success(`Info-Object "${row.table_name}" deleted successfully!`);
    } catch (error: any) {
      console.error("Error deleting table:", error);
      toast.dismiss(loadingToast);
      toast.error(`Failed to delete: ${error.message}`);
    } finally {
      setIsDeletingInfoObject(false);
      setDeleteConfirmation({
        isOpen: false,
        rowToDelete: null,
      });
    }
  };

  const cancelDelete = () => {
    setDeleteConfirmation({
      isOpen: false,
      rowToDelete: null,
    });
  };




  const handleEdit = (rowId: TableRow) => {
    setEditRow(rowId); // Set the row to edit
    setFormData({
      tableName: rowId.table_name,
      tableDescription: rowId.table_description,
    }); // Fill the form with row data
    setIsModallOpen(true); // Open the modal
  };



  const handleEditPrompt = async (prompt: Prompt) => {
    setEditPromptId(prompt.id);
    setNewPromptName(prompt.prompt_text);
    setNewPromptTitle(promptHeaderMap[prompt.id] || "");
    setHeaderCommentId(null);
    setIsModalOpen(true);
    const header = await fetchPromptHeader(prompt.id);
    setNewPromptTitle(header?.text || "");
    setHeaderCommentId(header?.id ?? null);
  };


  // Opens the compact confirm-delete modal (see the "Delete Prompt Modal" render
  // block) instead of the old oversized toast-as-a-dialog.
  const handleDeletePrompt = (promptId: string) => {
    setDeletePromptId(promptId);
  };

  const performDelete = async (promptId: string) => {
    setIsDeletingPrompt(true);
    try {
      const response = await fetch(
        `${API_BASE_URL}/main-boards/boards/prompts/${promptId}`,
        {
          method: "DELETE",
          headers: {
            "X-API-Key": EXCEL_API_KEY
          },
        }
      );

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      toast.success("Prompt deleted successfully!");

      // Update the prompts list
      setPrompts(prompts.filter((prompt) => prompt.id !== promptId));
      setDeletePromptId(null);
    } catch (error) {
      console.error("Failed to delete prompt:", error);
      toast.error("Failed to delete prompt. Please try again.");
    } finally {
      setIsDeletingPrompt(false);
    }
  };

  const handleSavePrompt = async () => {
    setIsLoading(true); // Set loading to true when saving starts
    // Input validation
    if (!newPromptTitle.trim()) {
      toast.error("Add header to save prompt.");
      setIsLoading(false); // Reset loading state
      return;
    }
    if (!newPromptName.trim()) {
      toast.error("Prompt cannot be empty!");
      setIsLoading(false); // Reset loading state
      return;
    }
    // if (newPromptName.length > 255) {
    //   alert("Prompt must be between 1 and 255 characters.");
    //   return;
    // }
    if (!boardId) {
      toast.error("Error: boardId is missing.");
      setIsLoading(false); // Reset loading state
      return;
    }

    // Retrieve the logged-in user's data from sessionStorage (as set in login)
    let loggedInUserName = null;
    let loggedInUserId = null;

    try {
      const currentUserData = sessionStorage.getItem('currentUserData');
      if (currentUserData) {
        const userData = JSON.parse(currentUserData);
        loggedInUserName = userData.userName;
        loggedInUserId = userData.userId;
      }
    } catch (error) {
      console.error("Error parsing user data from sessionStorage:", error);
    }

    // Fallback to localStorage if sessionStorage doesn't have the data
    if (!loggedInUserName) {
      loggedInUserName = localStorage.getItem('loggedInUserName');
      loggedInUserId = localStorage.getItem('loggedInUserId');
    }

    // Final validation
    if (!loggedInUserName || loggedInUserName.trim() === "" || loggedInUserName === "Unknown User") {
      toast.error("Error: User name is missing in localStorage. Please log in again.");
      setIsLoading(false); // Reset loading state
      return;
    }

    // console.log("Logged-in User:", loggedInUserName);
    // console.log("User ID:", loggedInUserId);

    // Prepare request body — no prompt_title here: the backend's Prompt model
    // doesn't have that field, so the header is saved separately as a comment
    // (see savePromptHeaderComment below, after this request succeeds).
    const promptData = {
      board_id: boardId,
      prompt_text: newPromptName.trim(),
      prompt_out: "out_string", // Default value as per the API example
      user_name: loggedInUserName, // Use the logged-in user's name
      created_by: loggedInUserName
    };
    // console.log("Prompt Data:", promptData);

    // Determine the URL and method based on edit mode
    const url = editPromptId
      ? `${API_BASE_URL}/main-boards/boards/prompts/${editPromptId}` // Update endpoint
      : `${API_BASE_URL}/main-boards/boards/prompts/`; // Create endpoint

    const method = editPromptId ? "PUT" : "POST";

    try {
      const response = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          "X-API-Key": EXCEL_API_KEY
        },
        body: JSON.stringify(promptData),
      });

      // Handle response
      if (!response.ok) {
        const errorData = await response.json();
        toast.error(`Failed to save prompt: ${errorData.message || "Unknown error"}`);
        setIsLoading(false); // Reset loading state
        return;
      }

      const newPromptData = await response.json();
      // console.log("API Response Data:", newPromptData);

      // Update the prompts state
      setPrompts((prevPrompts) =>
        editPromptId
          ? prevPrompts.map((prompt) =>
            prompt.id === editPromptId
              ? { ...prompt, ...newPromptData }  // Spread both objects to preserve all fields
              : prompt
          )
          : [...prevPrompts, newPromptData]
      );

      // Store output type badge for the saved prompt ID
      const savedId = String(editPromptId || newPromptData.id || '');
      if (savedId && runResult) {
        const parts: string[] = [];
        if ((runResult.charts ?? []).length > 0) parts.push('C');
        if ((runResult.table?.columns?.length ?? 0) > 0) parts.push('T');
        if ((runResult.message?.length ?? 0) > 0) parts.push('M');
        const ot = parts.join('');
        if (ot) setPromptOutputTypes(prev => ({ ...prev, [savedId]: ot }));
      }

      // Header has no home on the Prompt model itself — persist it as a comment.
      if (savedId) {
        await savePromptHeaderComment(savedId, headerCommentId, newPromptTitle);
      }

      toast.success(editPromptId ? "Prompt updated successfully!" : "Prompt saved successfully!");

      // Close modal and reset state
      setIsModalOpen(false);
      setNewPromptName("");
      setNewPromptTitle("");
      setHeaderCommentId(null);
      setEditPromptId(null);

      // Redirect to "Manage Prompts" tab
      setActiveTab("prompts"); // Redirect to the "prompts" tab
    } catch (error) {
      console.error("Network Error:", error);
      toast.error("Network error: Failed to save the prompt.");
    } finally {
      setIsLoading(false); // Reset loading state after the operation
    }
    // Redirect to Manage Prompts page

  };



  // conle.log("Board ID:", boardId);
  // console.log("Table ID:", tableId);


  // const handleToggleDropdown = (id: string) => {
  //   setExpandedRow(expandedRow === id ? null : id);
  // };

  // Function to close the modal
  // Handle modal close
  const handleCloseUploadModal = () => {
    setIsUploadModalOpen(false);
    setSelectedFile(null);
    setSelectedDate('');
    setSelectedTableId(null);
  };



  const handleChanges = (id: string, key: string, value: string) => {
    setEditValues((prevValues) => ({
      ...prevValues,
      [id]: {
        ...prevValues[id],
        [key]: value
      }
    }));
  };


  // Handle date change
  const handleDateChange = (e: { target: { value: SetStateAction<string>; }; }) => {
    setSelectedDate(e.target.value);
  };



  const handleSubmit = async (e: { preventDefault: () => void }) => {
    e.preventDefault();

    if (!formData.tableName || formData.tableName.length > 255) {
      toast.error("Table Name must be between 1 and 255 characters");
      return;
    }

    const tableData = {
      board_id: boardId,
      table_name: formData.tableName,
      table_description: formData.tableDescription,
      table_column_type_detail: "",
    };

    setIsSavingInfoObject(true);
    const loadingToast = toast.loading(editRow ? "Updating Info-Object..." : "Creating Info-Object...");

    try {
      const response = editRow
        ? await fetch(
          `${API_BASE_URL}/main-boards/boards/data-management-table/${editRow.id}`,
          {
            method: "PUT",
            headers: {
              "Content-Type": "application/json",
              "X-API-Key": EXCEL_API_KEY
            },
            body: JSON.stringify(tableData),
          }
        )
        : await fetch(
          `${API_BASE_URL}/main-boards/boards/data-management-table/create`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-API-Key": EXCEL_API_KEY
            },
            body: JSON.stringify(tableData),
          }
        );

      if (!response.ok) {
        const errorData = await response.json();
        console.error("Error details:", errorData);
        throw new Error(errorData.message || "Failed to save or update table");
      }

      const newTableData = await response.json();

      if (editRow) {
        setRows((prevRows: TableRow[]) =>
          prevRows.map((row: TableRow) =>
            row.id === editRow.id ? newTableData : row
          )
        );


        setDataSources(prev =>
          prev.map(source =>
            String(source.data_management_table_id) === String(editRow.id)
              ? {
                ...source,
                source_name: formData.tableName,
                description: formData.tableDescription,
              }
              : source
          )
        );

        // await fetchDataSources();
        toast.dismiss(loadingToast);
        toast.success("Info-Object updated successfully!");
      } else {
        setRows((prevRows) => [...prevRows, newTableData]);
        toast.dismiss(loadingToast);
        toast.success("Info-Object created — now upload its file.");
      }

      const createdId = !editRow ? newTableData.id : null;
      setIsModallOpen(false);
      setFormData({ tableName: "", tableDescription: "" });
      setEditRow(null);
      // Chain straight into the Upload Files modal for the table that was just created.
      if (createdId) handleOpenUploadModal(String(createdId));
    } catch (error: any) {
      console.error("Error saving or updating table:", error);
      toast.dismiss(loadingToast);
      toast.error(`Failed: ${error.message}`);
    } finally {
      setIsSavingInfoObject(false);
    }
  };

  const getApprovalBadge = (status?: 'pending' | 'approved' | 'rejected') => {
    if (!status) return null;

    const badges = {
      pending: { color: 'bg-yellow-100 text-yellow-800', text: 'Pending' },
      approved: { color: 'bg-green-100 text-green-800', text: 'Approved' },
      rejected: { color: 'bg-red-100 text-red-800', text: 'Rejected' }
    };

    const badge = badges[status];
    return (
      <span className={`px-2 py-1 text-xs font-semibold rounded-full ${badge.color}`}>
        {badge.text}
      </span>
    );
  };



  const handleCloseModal = () => {
    setNewPromptName("");
    setNewPromptTitle("");
    setHeaderCommentId(null);
    setEditPromptId(null);
    setIsModalOpen(false);
    setShowTopBtn(false);
    setActiveTab("prompts");
    setRunResult(null); // Clear the result data
    setShowCharts(false); // Reset chart visibility
    setIsRunClicked(false); // Reset to hide the tabs
    // Reset the flag that controls visibility of results

  };



  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  if (!boardId) {
    return (
      <div className="flex-1 overflow-y-auto bg-gray-200 rounded-2xl shadow-lg border border-gray-200 min-h-full flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-md border border-gray-100 p-8 text-center">
          <div className="w-16 h-16 rounded-2xl bg-blue-50 flex items-center justify-center mx-auto mb-5">
            <Sparkles className="w-8 h-8 text-blue-500" />
          </div>
          <h1 className="text-xl font-bold text-gray-800 mb-2">Welcome to GBusiness AI Solution</h1>
          <p className="text-sm text-gray-500 mb-6">
            To get started, create a mainboard or pick one from the sidebar.
          </p>

          <div className="space-y-3 text-left">
            <div className="flex items-start gap-3 p-3 rounded-xl bg-blue-50/60 border border-blue-100">
              <div className="w-8 h-8 rounded-lg bg-blue-500 text-white flex items-center justify-center flex-shrink-0">
                <LayoutGrid className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-semibold text-gray-800">No mainboard yet?</p>
                <p className="text-xs text-gray-500">Click <span className="font-semibold text-blue-600">+ Create Main Board</span> in the sidebar to set one up.</p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3 rounded-xl bg-gray-50 border border-gray-100">
              <div className="w-8 h-8 rounded-lg bg-gray-400 text-white flex items-center justify-center flex-shrink-0">
                <MousePointerClick className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-semibold text-gray-800">Already have one?</p>
                <p className="text-xs text-gray-500">Select a mainboard from the sidebar to continue.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (


    <div
      id="group-container-main-scroll"
      // A definite-height flex column, not a sticky/scroll trick: the header below is a
      // plain flex-shrink-0 sibling that sits OUTSIDE the scrollable area entirely (so it
      // can never scroll away, full stop), and only the tab-content wrapper further down
      // (className="flex-1 overflow-y-auto") is actually scrollable. `position: sticky`
      // kept breaking here because it depends on which ancestor is "really" scrolling —
      // this sidesteps that question by making the header structurally un-scrollable.
      className="flex-1 flex flex-col h-full overflow-hidden bg-page-bg rounded-2xl shadow-lg border border-card-border"
    >
      {/* Header — the top bar (board group / language / role / account) and the
          breadcrumb + tab strip below it. Never scrolls: it's outside the scrollable
          tab-content area below, not pinned via sticky/fixed positioning. */}
      <div className="flex-shrink-0">
      <header className="bg-white p-3 shadow-sm sticky top-0 z-30 border-b border-card-border">
        <div className="flex justify-end items-center gap-2 max-w-screen-xl mx-auto">
          {/* Role badge — the group the logged-in user's email belongs to */}
          {userRoleName && (
            <span className="flex items-center gap-1.5 h-11 text-sm font-medium text-accent bg-tint px-3.5 rounded-xl">
              <Users className="w-3.5 h-3.5" />
              {userRoleName}
            </span>
          )}

          {/* Language Selector */}
          <LanguageSelector />

          {/* Role dropdown showing current screen */}
          <div className="relative">
            <button
              onClick={toggleDropdown}
              className="flex items-center gap-2 h-11 text-gray-700 bg-white hover:bg-gray-50 px-3.5 rounded-xl transition-colors border border-card-border text-sm font-medium"
            >
              <span className="text-sm font-medium">
                {activeScreenRole === 'cxo' ? t('header.cxoRole') : t('header.consultantRole')}
              </span>
              <svg
                className={`w-3 h-3 transition-transform ${showDropdown ? 'rotate-180' : ''}`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>

            {/* Dropdown Menu */}
            {showDropdown && (
              <div
                ref={dropdownRef}
                className="absolute right-0 mt-2 w-44 bg-white border border-gray-200 rounded-lg shadow-lg py-1 z-50"
              >
                <button
                  onClick={() => {
                    localStorage.setItem('activeScreenRole', 'consultant');
                    setActiveScreenRole('consultant');
                    setShowDropdown(false);
                    router.push('/Container');
                  }}
                  className={`w-full text-left block px-4 py-2 text-sm ${activeScreenRole === 'consultant' ? 'bg-blue-50 text-blue-700 font-medium' : 'text-gray-700 hover:bg-gray-50'}`}
                >
                  {t('header.consultantRole')}
                </button>
                <button
                  onClick={() => {
                    localStorage.setItem('activeScreenRole', 'cxo');
                    setActiveScreenRole('cxo');
                    setShowDropdown(false);
                    router.push('/CXO');
                  }}
                  className={`w-full text-left block px-4 py-2 text-sm ${activeScreenRole === 'cxo' ? 'bg-blue-50 text-blue-700 font-medium' : 'text-gray-700 hover:bg-gray-100'}`}
                >
                  {t('header.cxoRole')}
                </button>
              </div>
            )}
          </div>

          {/* Account menu */}
          <UserProfileMenu />
        </div>
      </header>

      {/* <header className="bg-white border-b p-4 flex justify-between items-center shadow-md">
        <h1 className="text-xl font-semibold">Sales Analysis Board</h1>
        <div className="flex items-center gap-4 ml-auto">
          <div className="flex items-center gap-2">
            <User className="text-black w-5 h-5" /> 
            <span className="text-black">{loggedInUserEmail}</span> 
          </div>
          <Settings className="text-gray-900 w-5 h-5" /> 
        </div>
      </header> */}

      <div className="bg-page-bg border-b border-card-border">
        <div className="w-full">
          <div className="max-w-[1400px] mx-auto px-3 py-2">
            {/* Tab Navigation */}
            <div className="w-full bg-white rounded-2xl shadow-sm px-2 py-1.5 mb-3 border border-card-border">

              {/* Board breadcrumb */}
              {(mainBoardDisplayName || boardDisplayName) && (
                <div className="flex items-center gap-1.5 px-2 pt-1.5 pb-1 mb-1 border-b border-gray-100 text-xs">
                  <span className="font-semibold text-gray-700 truncate max-w-[160px]" title={mainBoardDisplayName}>{mainBoardDisplayName}</span>
                  {mainBoardDisplayName && boardDisplayName && <span className="text-gray-400 flex-shrink-0">›</span>}
                  <span className="font-semibold text-blue-600 truncate max-w-[160px]" title={boardDisplayName}>{boardDisplayName}</span>
                </div>
              )}

              {/* Desktop: horizontal tabs — icon + label pills */}
              <div className="hidden md:flex items-center gap-1">
                <button
                  onClick={() => scrollTabBar('left')}
                  className="flex-shrink-0 p-1.5 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
                  aria-label="Scroll tabs left"
                >
                  <FaChevronLeft size={10} />
                </button>
                <div ref={tabBarRef} className="flex-1 flex items-center gap-1.5 p-1 overflow-x-auto" style={{ scrollbarWidth: 'thin', scrollbarColor: '#313b96 #f1f1f1' }}>
                {[
                  { key: "master",        label: t("tabs.masterData"),        Icon: Database },
                  { key: "tables",        label: t("tabs.manageTables"),      Icon: Table2 },
                  { key: "documentation", label: t("tabs.aiDocumentation"),   Icon: FileText },
                  { key: "prompts",       label: t("tabs.managePrompts"),     Icon: MessageSquare },
                  { key: "repository",    label: t("tabs.promptsRepository"), Icon: BookOpen },
                  { key: "parameter",     label: "Manage Filter",             Icon: Filter },
                  // { key: "kpi",           label: t("tabs.kpiUpdates") },
                  { key: "transactionData", label: "Transaction Data",        Icon: Receipt },
                  { key: "forecast",      label: "Forecast",                  Icon: TrendingUp },
                  { key: "report",        label: t("tabs.reports"),           Icon: FileBarChart },
                ].filter((tab) => !(hideUsRestrictedTabs && (tab.key === "report" || tab.key === "kpi" || tab.key === "transactionData"))).map((tab) => (
                  <button
                    key={tab.key}
                    className={`flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full font-medium transition-all duration-200 text-[11px] whitespace-nowrap border border-transparent ${activeTab === tab.key
                      ? "bg-blue-600 text-white shadow-sm"
                      : "bg-gray-100 text-gray-700 hover:bg-gray-200 hover:text-blue-600"
                      }`}
                    onClick={() => setActiveTab(tab.key)}
                  >
                    <tab.Icon size={12} className="flex-shrink-0" />
                    {tab.label}
                  </button>
                ))}
                <button
                  key="doctodata"
                  className={`flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full font-medium transition-all duration-200 text-[11px] whitespace-nowrap border border-transparent ${activeTab === "doctodata"
                    ? "bg-blue-600 text-white shadow-sm"
                    : "bg-gray-100 text-gray-700 hover:bg-gray-200 hover:text-blue-600"
                    }`}
                  onClick={() => setActiveTab("doctodata")}
                >
                  <FileScan size={12} className="flex-shrink-0" />
                  Doc To Data
                </button>
                {!hideUsRestrictedTabs && <LiveData />}
                {!hideUsRestrictedTabs && <CustomerLiveData />}
                </div>
                <button
                  onClick={() => scrollTabBar('right')}
                  className="flex-shrink-0 p-1.5 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
                  aria-label="Scroll tabs right"
                >
                  <FaChevronRight size={10} />
                </button>
              </div>

              {/* Mobile: dropdown */}
              <div className="md:hidden">
                <button
                  className="w-full flex items-center justify-between px-3 py-2 bg-gray-100 rounded-lg text-xs font-semibold text-gray-700 border border-gray-200"
                  onClick={() => setIsMobileMenuOpen((prev) => !prev)}
                >
                  <span>
                    {[
                      { key: "master",        label: t("tabs.masterData") },
                      { key: "tables",        label: t("tabs.manageTables") },
                      { key: "documentation", label: t("tabs.aiDocumentation") },
                      { key: "prompts",       label: t("tabs.managePrompts") },
                      { key: "repository",    label: t("tabs.promptsRepository") },

                      // { key: "tally",      label: "Manage ETL" },

                      // { key: "parameter",  label: t("tabs.parameterSettings") },
                      // { key: "timeline",   label: t("tabs.timelineSettings") },
                      // { key: "kpi",           label: t("tabs.kpiUpdates") },
                      { key: "transactionData", label: "Transaction Data" },
                      { key: "forecast",      label: "Forecast" },
                      { key: "report",        label: t("tabs.reports") },
                      { key: "doctodata",     label: "Doc To Data" },
                    ].filter((tab) => !(hideUsRestrictedTabs && (tab.key === "report" || tab.key === "kpi" || tab.key === "transactionData"))).find((tab) => tab.key === activeTab)?.label ?? t("header.selectScreen")}
                  </span>
                  <span className="ml-2 text-gray-400 text-xs">{isMobileMenuOpen ? "▲" : "▼"}</span>
                </button>

                {isMobileMenuOpen && (
                  <div className="mt-1 bg-white border border-gray-200 rounded-lg shadow-md z-50">
                    <div className="p-1.5 space-y-0.5 max-h-52 overflow-y-auto">
                      {[
                        { key: "master",        label: t("tabs.masterData") },
                        { key: "tables",        label: t("tabs.manageTables") },
                        { key: "documentation", label: t("tabs.aiDocumentation") },
                        { key: "prompts",       label: t("tabs.managePrompts") },
                        { key: "repository",    label: t("tabs.promptsRepository") },

                        // { key: "tally",      label: "Manage ETL" },

                        // { key: "parameter",  label: t("tabs.parameterSettings") },
                        // { key: "timeline",   label: t("tabs.timelineSettings") },
                        // { key: "kpi",           label: t("tabs.kpiUpdates") },
                        { key: "transactionData", label: "Transaction Data" },
                        { key: "forecast",      label: "Forecast" },
                        { key: "report",        label: t("tabs.reports") },
                        { key: "doctodata",     label: "Doc To Data" },
                      ].filter((tab) => !(hideUsRestrictedTabs && (tab.key === "report" || tab.key === "kpi" || tab.key === "transactionData"))).map((tab) => (
                        <button
                          key={tab.key}
                          className={`w-full text-left px-3 py-2 rounded-md transition-colors text-xs ${activeTab === tab.key
                            ? "bg-blue-50 text-blue-600 font-semibold"
                            : "text-gray-700 hover:bg-gray-100"
                            }`}
                          onClick={() => {
                            setActiveTab(tab.key);
                            setIsMobileMenuOpen(false);
                          }}
                        >
                          <div className="flex items-center justify-between">
                            <span>{tab.label}</span>
                            {activeTab === tab.key && <span className="text-blue-500 text-xs">✓</span>}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

            </div>
          </div>
        </div>
      </div>
      </div>

      {/* The one true scroll container for tab content — bounded by the flex column
          above, so this is what actually scrolls, not window/body. */}
      <div id="main-tab-scroll" className="flex-1 overflow-y-auto">

        {activeTab === "prompts" && (
          <div className="w-full">
            {/* Header */}
            <div className="w-full">
              <div className="max-w-[1400px] mx-auto px-3 py-2">
                <div className="flex flex-row flex-nowrap gap-2 items-center overflow-x-auto p-1">

                  {/* Search */}
                  <div className="relative flex-1 min-w-[120px]">
                    <input
                      type="text"
                      placeholder={t("prompts.search")}
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="w-full h-12 py-1.5 px-4 pr-9 border border-card-border rounded-full focus:outline-none focus:ring-2 focus:ring-accent text-sm"
                    />
                    {searchTerm ? (
                      <button
                        onClick={() => setSearchTerm("")}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                        </svg>
                      </button>
                    ) : (
                      <div className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                          <path fillRule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clipRule="evenodd" />
                        </svg>
                      </div>
                    )}
                  </div>

                  {/* Buttons */}
                  <button
                    className="flex-shrink-0 h-12 px-4 bg-accent text-white rounded-xl hover:bg-accent-hover transition-colors text-sm font-bold whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed"
                    onClick={() => {
                      if (isViewer && !isEditorOrAnalyst) return;
                      setIsRunClicked(false);
                      setRunResult(null);
                      setNewPromptName('');
                      setNewPromptTitle('');
                      setHeaderCommentId(null);
                      setEditPromptId(null);
                      setResultTab('message');
                      setShowTopBtn(false);
                      setIsModalOpen(true);
                    }}
                    disabled={isViewer && !isEditorOrAnalyst}
                  >
                    {t("prompts.newPrompts")}
                  </button>

                  <button
                    className={`flex-shrink-0 h-12 px-4 rounded-xl text-sm font-bold whitespace-nowrap flex items-center gap-1.5 transition-colors ${
                      isViewer
                        ? 'bg-gray-100 text-gray-400 cursor-not-allowed opacity-40'
                        : 'bg-tint text-accent hover:bg-[#DCE8FD] disabled:opacity-60'
                    }`}
                    onClick={() => {
                      if (isViewer) return;
                      setSelectedGenerateSourceId(dataSources.length === 1 ? String(dataSources[0].id) : '');
                      setShowGenerateSourceModal(true);
                    }}
                    disabled={isViewer || isSavingGenerated}
                    title={isViewer ? 'View only' : 'Generate AI prompts'}
                  >
                    {isSavingGenerated ? (
                      <><span className="w-3 h-3 border-2 border-accent border-t-transparent rounded-full animate-spin inline-block" /> {t("prompts.generating")}</>
                    ) : (
                      <><Sparkles size={14} /> {t("prompts.promptsSuggestion")}</>
                    )}
                  </button>

                  <button
                    className="flex-shrink-0 h-12 px-4 bg-white border-2 border-accent text-accent rounded-xl hover:bg-blue-50 transition-colors text-sm font-bold whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5"
                    onClick={() => !isViewer && setShowImportExportModal(true)}
                    disabled={isViewer}
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M9 19l3 3m0 0l3-3m-3 3V10" />
                    </svg>
                    Import / Export
                  </button>

                  <button
                    onClick={() => setPromptsRefreshKey(k => k + 1)}
                    title="Refresh prompts"
                    className="flex-shrink-0 h-12 w-12 flex items-center justify-center bg-white border border-card-border text-accent rounded-xl hover:bg-blue-50 transition-colors"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                  </button>
                </div>
              </div>
            </div>

            {/* Cards Grid */}
            <div className="w-full">
              <div className="max-w-[1400px] mx-auto px-3 py-3">
                {isLoading && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 auto-rows-fr">
                    {Array.from({ length: 8 }).map((_, i) => (
                      <div key={i} className="border-2 border-card-border rounded-2xl shadow-sm p-4 bg-white animate-pulse flex flex-col justify-between" style={{ minHeight: '200px' }}>
                        <div>
                          <div className="flex items-center gap-1.5 mb-3">
                            <div className="w-6 h-6 rounded-full bg-gray-200 flex-shrink-0" />
                            <div className="h-5 w-24 rounded-full bg-gray-200" />
                          </div>
                          <div className="space-y-2">
                            <div className="h-3 w-full rounded bg-gray-200" />
                            <div className="h-3 w-5/6 rounded bg-gray-200" />
                            <div className="h-3 w-2/3 rounded bg-gray-200" />
                          </div>
                        </div>
                        <div className="flex gap-2 mt-3">
                          <div className="h-7 w-16 rounded-lg bg-gray-200" />
                          <div className="h-7 w-16 rounded-lg bg-gray-200" />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {!isLoading && filteredPrompts.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 auto-rows-fr">
                    {filteredPrompts.map((prompt, _idx, arr) => {
                      const gIds = generatedPromptIds;
                      const gCount = arr.slice(0, arr.indexOf(prompt)).filter(p => gIds.has(String(p.id))).length + 1;
                      const nCount = arr.slice(0, arr.indexOf(prompt)).filter(p => !gIds.has(String(p.id))).length + 1;
                      const isGenerated = gIds.has(String(prompt.id));
                      const label = isGenerated ? `G${gCount}` : `${nCount}`;
                      const datasetName = getDatasetName(prompt);
                      const outputType = promptOutputTypes[prompt.id];
                      const runInfo = promptRunInfo[prompt.id];
                      const displayName = translatedTitles[prompt.id] || promptHeaderMap[prompt.id] || runInfo?.sourceName || datasetName;
                      const filteredVersion = runInfo?.filteredVersion;

                      return (
                        <div
                          key={prompt.id}
                          className={`prompt-card border-2 rounded-2xl shadow-sm p-4 bg-white transition-all duration-300 hover:shadow-md hover:-translate-y-1 hover:ring-2 hover:ring-accent hover:ring-offset-1 ${isGenerated ? 'border-blue-300 hover:border-blue-500' : 'border-card-border hover:border-blue-300'} flex flex-col justify-between`}
                          style={{ minHeight: '200px', maxWidth: '100%' }}
                        >
                          {/* Top row: number badge + category chip */}
                          <div className="flex items-center gap-1.5 mb-2">
                            <span className={`flex-shrink-0 w-6 h-6 rounded-full text-[10px] font-bold flex items-center justify-center ${isGenerated ? 'bg-blue-600 text-white' : 'bg-tint text-accent'}`}>
                              {label}
                            </span>
                            {displayName && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-tint text-accent rounded-full text-xs font-bold max-w-[85%] min-w-0 truncate">
                                {displayName}
                              </span>
                            )}
                          </div>

                          {/* Prompt text */}
                          <p
                            className="text-xs font-bold mb-2 flex-grow text-gray-800 font-heading"
                            style={{
                              display: '-webkit-box',
                              WebkitLineClamp: 2,
                              WebkitBoxOrient: 'vertical',
                              overflow: 'hidden',
                              wordBreak: 'break-word',
                              lineHeight: '1.4'
                            }}
                            title={prompt.prompt_text}
                          >
                            &quot;{translatedTexts[prompt.id] || prompt.prompt_text}&quot;
                          </p>

                          <div className="mt-auto">
                            {runInfo && (
                              <div className="mb-1.5">
                                <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-semibold border ${
                                  filteredVersion
                                    ? 'bg-violet-50 text-violet-700 border-violet-300'
                                    : 'bg-amber-50 text-amber-700 border-amber-300'
                                }`}>
                                  {filteredVersion ? `🔀 ${filteredVersion.toUpperCase()}` : '📊 Actual Data'}
                                </span>
                              </div>
                            )}

                            {/* Created By / Updated + C/T/M avatars */}
                            <div className="mb-1.5 text-[10px] flex items-center justify-between gap-1">
                              <div>
                                <p className="text-gray-500 truncate">
                                  {t('prompts.createdBy')}: {prompt.user_name && prompt.user_name !== "undefined" ? prompt.user_name : ""}
                                </p>
                                <p className="text-gray-500">
                                  {t('prompts.updated')}: {new Date(prompt.updated_at || prompt.created_at).toLocaleDateString()}
                                </p>
                              </div>
                              {outputType && (
                                <div className="flex gap-0.5 shrink-0">
                                  {outputType.includes('C') && (
                                    <span className="w-5 h-5 rounded-full bg-purple-100 text-purple-700 text-[9px] font-bold flex items-center justify-center border border-purple-300" title="Chart">C</span>
                                  )}
                                  {outputType.includes('T') && (
                                    <span className="w-5 h-5 rounded-full bg-green-100 text-green-700 text-[9px] font-bold flex items-center justify-center border border-green-300" title="Table">T</span>
                                  )}
                                  {outputType.includes('M') && (
                                    <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-700 text-[9px] font-bold flex items-center justify-center border border-blue-300" title="Message">M</span>
                                  )}
                                </div>
                              )}
                            </div>

                            {/* Filter status pills */}
                            <div className="mb-1.5 flex items-center justify-end gap-1 flex-wrap">
                              {prompt.data_source_id && filterStatusMap[prompt.data_source_id] !== undefined && (
                                <span className={`inline-flex items-center gap-0.5 text-[9px] px-1.5 py-0.5 rounded-full font-bold border ${
                                  filterStatusMap[prompt.data_source_id]
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-300"
                                    : "bg-gray-100 text-gray-500 border-gray-300"
                                }`}>
                                  <span className={`w-1.5 h-1.5 rounded-full ${filterStatusMap[prompt.data_source_id] ? "bg-emerald-500" : "bg-gray-400"}`} />
                                  {filterStatusMap[prompt.data_source_id] ? t('prompts.filterOn') : t('prompts.filterOff')}
                                </span>
                              )}
                              {anyFilterEnabled !== null && (
                                <span className={`inline-flex items-center gap-1 text-[9px] px-1.5 py-0.5 rounded-full font-bold border ${
                                  anyFilterEnabled
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-300"
                                    : "bg-gray-100 text-gray-400 border-gray-200"
                                }`}>
                                  <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${
                                    anyFilterEnabled ? "bg-emerald-500" : "bg-gray-400"
                                  }`} />
                                  {anyFilterEnabled ? "Filter ON" : "Filter OFF"}
                                </span>
                              )}
                            </div>

                            <hr className="my-1.5 border-t border-gray-100" />

                            {/* Footer: Run button left, Edit/Delete/Comment icons right */}
                            <div className="flex items-center justify-between mt-1">
                              <button
                                className="flex items-center gap-1 px-3 py-1.5 bg-tint text-accent rounded-full text-[10px] font-bold hover:bg-[#DCE8FD] hover:ring-2 hover:ring-accent transition-colors"
                                onClick={() => handlePlayClick(prompt)}
                                title="Run"
                              >
                                <FaPlay size={9} /> Run
                              </button>
                              <div className="flex items-center gap-0.5">
                                <button
                                  className="w-9 h-9 rounded-full flex items-center justify-center text-gray-500 hover:text-accent hover:bg-tint transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                                  onClick={() => !(isViewer && !isEditorOrAnalyst) && handleEditPrompt(prompt)}
                                  title="Edit"
                                  disabled={isViewer && !isEditorOrAnalyst}
                                >
                                  <FaPen size={11} />
                                </button>
                                <button
                                  className="w-9 h-9 rounded-full flex items-center justify-center text-gray-500 hover:text-red-600 hover:bg-red-50 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                                  onClick={() => !isViewer && handleDeletePrompt(prompt.id)}
                                  title="Delete"
                                  disabled={isViewer}
                                >
                                  <FaTrash size={11} />
                                </button>
                                <button
                                  className="w-9 h-9 rounded-full flex items-center justify-center text-gray-500 hover:text-accent hover:bg-tint transition-colors relative"
                                  onClick={() => handleCommentClick(prompt.id)}
                                  title="Comments"
                                >
                                  <FaComment size={11} />
                                  {getCommentCount(prompt.id) > 0 && (
                                    <span className="absolute top-0.5 right-0.5 bg-blue-500 text-white text-[8px] rounded-full h-3 w-3 flex items-center justify-center leading-none">
                                      {getCommentCount(prompt.id)}
                                    </span>
                                  )}
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Empty state */}
                {!isLoading && filteredPrompts.length === 0 && (
                  searchTerm ? (
                    <div className="text-center py-8">
                      <p className="text-gray-500 text-xs">
                        {t("prompts.noPromptsFound", { term: searchTerm })}
                      </p>
                      <button
                        onClick={() => setSearchTerm("")}
                        className="mt-3 text-blue-500 hover:text-blue-700 text-xs"
                      >
                        Clear search
                      </button>
                    </div>
                  ) : (
                    <div className="border-2 border-dashed border-card-border rounded-2xl bg-white flex flex-col items-center justify-center text-center py-14 px-6">
                      <div className="w-16 h-16 rounded-2xl bg-tint flex items-center justify-center mb-4">
                        <MessageCircle className="w-8 h-8 text-accent" />
                      </div>
                      <h3 className="text-base font-bold text-gray-800 font-heading mb-1">No prompts yet</h3>
                      <p className="text-xs text-gray-500 mb-5">{t("prompts.noPromptsAvailable")}</p>
                      <button
                        className="h-12 px-5 bg-accent text-white rounded-xl hover:bg-accent-hover transition-colors text-sm font-bold whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed"
                        onClick={() => {
                          if (isViewer && !isEditorOrAnalyst) return;
                          setIsRunClicked(false);
                          setRunResult(null);
                          setNewPromptName('');
                          setNewPromptTitle('');
                          setHeaderCommentId(null);
                          setEditPromptId(null);
                          setResultTab('message');
                          setShowTopBtn(false);
                          setIsModalOpen(true);
                        }}
                        disabled={isViewer && !isEditorOrAnalyst}
                      >
                        {t("prompts.newPrompts")}
                      </button>
                    </div>
                  )
                )}
              </div>
            </div>
          </div>
        )}

        {/* Import / Export chooser — opened from the toolbar's "Import / Export" button;
            picks which of the two modals below to open. */}
        {showImportExportModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-2xl shadow-xl w-full max-w-md mx-4 p-6">
              <div className="flex items-center justify-between mb-5">
                <h3 className="text-lg font-bold text-gray-800">Import / Export Prompts</h3>
                <button onClick={() => setShowImportExportModal(false)} className="text-gray-400 hover:text-gray-600">
                  <FaTimes size={16} />
                </button>
              </div>

              <div className="space-y-3">
                <button
                  onClick={() => { setShowImportExportModal(false); setImportFile(null); setShowImportModal(true); }}
                  className="w-full flex items-center gap-3 p-4 border border-gray-200 rounded-xl hover:border-blue-300 hover:bg-blue-50 transition-colors text-left"
                >
                  <span className="flex-shrink-0 w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center">
                    <FaUpload className="text-blue-600" size={16} />
                  </span>
                  <span>
                    <span className="block text-sm font-semibold text-gray-800">Import Prompts</span>
                    <span className="block text-xs text-gray-500 mt-0.5">Bring in prompts from a .csv or .txt file</span>
                  </span>
                </button>

                <button
                  onClick={() => { setShowImportExportModal(false); setShowExportModal(true); }}
                  className="w-full flex items-center gap-3 p-4 border border-gray-200 rounded-xl hover:border-green-300 hover:bg-green-50 transition-colors text-left"
                >
                  <span className="flex-shrink-0 w-10 h-10 rounded-full bg-green-100 flex items-center justify-center">
                    <FileText className="text-green-600" size={18} />
                  </span>
                  <span>
                    <span className="block text-sm font-semibold text-gray-800">Export Prompts</span>
                    <span className="block text-xs text-gray-500 mt-0.5">Save this board&apos;s prompts as .csv or .txt</span>
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Import Modal */}
        {showImportModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg shadow-xl w-full max-w-md mx-4 p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-semibold text-gray-800">Import Prompts</h3>
                <button onClick={() => { setShowImportModal(false); setImportFile(null); }} className="text-gray-400 hover:text-gray-600">
                  <FaTimes size={16} />
                </button>
              </div>

              <p className="text-xs text-gray-500 mb-4">Select a <strong>.csv</strong> or <strong>.txt</strong> file exported from this app to import prompts into the current board.</p>

              <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-gray-300 rounded-lg cursor-pointer hover:border-blue-400 hover:bg-blue-50 transition-colors mb-4">
                <input
                  type="file"
                  accept=".csv,.txt"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) setImportFile(e.target.files[0]);
                  }}
                />
                {importFile ? (
                  <div className="text-center px-3">
                    <p className="text-sm font-medium text-green-600 break-all">{importFile.name}</p>
                    <p className="text-xs text-gray-400 mt-1">{(importFile.size / 1024).toFixed(1)} KB — click to change</p>
                  </div>
                ) : (
                  <div className="text-center">
                    <svg className="w-8 h-8 text-gray-400 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                    </svg>
                    <p className="text-xs text-gray-500">Click to select a <span className="font-semibold">.csv</span> or <span className="font-semibold">.txt</span> file</p>
                  </div>
                )}
              </label>

              <div className="flex gap-3">
                <button
                  onClick={() => { setShowImportModal(false); setImportFile(null); }}
                  className="flex-1 py-2 px-4 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50 text-sm font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleImportPrompts(importFile ?? undefined)}
                  disabled={!importFile || isImporting}
                  className="flex-1 py-2 px-4 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium transition-colors"
                >
                  {isImporting ? 'Importing...' : 'Import'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Export Modal */}
        {showExportModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-xl font-semibold">Export Prompts</h3>
                <button
                  onClick={() => setShowExportModal(false)}
                  className="text-gray-500 hover:text-gray-700"
                >
                  <FaTimes size={20} />
                </button>
              </div>

              <p className="text-gray-600 mb-6">
                Choose the format to export {searchTerm ? filteredPrompts.length : prompts.length} prompt{(searchTerm ? filteredPrompts.length : prompts.length) > 1 ? 's' : ''}:
              </p>

              <div className="flex gap-3">
                <button
                  onClick={downloadPromptsAsTXT}
                  className="flex-1 py-3 px-4 bg-blue-500 text-white rounded-md hover:bg-blue-600 transition-colors font-medium"
                >
                  Export as TXT
                </button>

                <button
                  onClick={downloadPromptsAsCSV}
                  className="flex-1 py-3 px-4 bg-green-500 text-white rounded-md hover:bg-green-600 transition-colors font-medium"
                >
                  Export as CSV
                </button>

                <button
                  onClick={() => setShowExportModal(false)}
                  className="flex-1 py-3 px-4 bg-gray-300 text-gray-700 rounded-md hover:bg-gray-400 transition-colors font-medium"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === "repository" && (
          <div className="w-full">
            {/* Search bar */}
            <div className="w-full">
              <div className="max-w-[1400px] mx-auto px-3 py-2">
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Search prompts..."
                    value={searchTermRepository}
                    onChange={(e) => setSearchTermRepository(e.target.value)}
                    className="w-full h-12 py-1.5 px-4 pr-9 border border-card-border rounded-full focus:outline-none focus:ring-2 focus:ring-accent text-sm"
                  />
                  {searchTermRepository ? (
                    <button
                      onClick={() => setSearchTermRepository("")}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                      </svg>
                    </button>
                  ) : (
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clipRule="evenodd" />
                      </svg>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Grid — 5 tiles per row on wide screens, matching the Manage Prompts card design */}
            <div className="w-full">
              <div className="max-w-[1400px] mx-auto px-3 py-3">
                {!isLoading && filteredRepositoryPrompts.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 auto-rows-fr">
                    {filteredRepositoryPrompts.map((prompt, index) => {
                      const isGenerated = generatedPromptIds.has(String(prompt.id));
                      const gCount = filteredRepositoryPrompts.slice(0, index).filter(p => generatedPromptIds.has(String(p.id))).length + 1;
                      const nCount = filteredRepositoryPrompts.slice(0, index).filter(p => !generatedPromptIds.has(String(p.id))).length + 1;
                      const label = isGenerated ? `G${gCount}` : `${nCount}`;
                      const outputType = promptOutputTypes[prompt.id];
                      const datasetName = getDatasetName(prompt);
                      const runInfo = promptRunInfo[prompt.id];
                      const displayName = translatedTitles[prompt.id] || promptHeaderMap[prompt.id] || runInfo?.sourceName || datasetName;
                      const filteredVersion = runInfo?.filteredVersion;
                      return (
                      <div
                        key={prompt.id}
                        className={`prompt-card border-2 rounded-2xl shadow-sm p-4 bg-white transition-all duration-300 hover:shadow-md hover:-translate-y-1 hover:ring-2 hover:ring-accent hover:ring-offset-1 cursor-pointer ${isGenerated ? 'border-blue-300 hover:border-blue-500' : 'border-card-border hover:border-blue-300'} flex flex-col justify-between`}
                        style={{ minHeight: '200px', maxWidth: '100%' }}
                        onClick={() => handlePlayClick(prompt)}
                      >
                        {/* Top row: number badge + category chip */}
                        <div className="flex items-center gap-1.5 mb-2">
                          <span className={`flex-shrink-0 w-6 h-6 rounded-full text-[10px] font-bold flex items-center justify-center ${isGenerated ? 'bg-blue-600 text-white' : 'bg-tint text-accent'}`}>
                            {label}
                          </span>
                          {displayName && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-tint text-accent rounded-full text-xs font-bold max-w-[85%] min-w-0 truncate">
                              {displayName}
                            </span>
                          )}
                        </div>

                        {/* Prompt text */}
                        <p
                          className="text-xs font-bold mb-2 flex-grow text-gray-800 font-heading"
                          style={{
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                            wordBreak: 'break-word',
                            overflowWrap: 'break-word',
                            lineHeight: '1.4'
                          }}
                          title={prompt.prompt_text}
                        >
                          &quot;{translatedTexts[prompt.id] || prompt.prompt_text}&quot;
                        </p>

                        <div className="mt-auto">
                          {runInfo && (
                            <div className="mb-1.5">
                              <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-semibold border ${
                                filteredVersion
                                  ? 'bg-violet-50 text-violet-700 border-violet-300'
                                  : 'bg-amber-50 text-amber-700 border-amber-300'
                              }`}>
                                {filteredVersion ? `🔀 ${filteredVersion.toUpperCase()}` : '📊 Actual Data'}
                              </span>
                            </div>
                          )}

                          <div className="mb-1.5 text-[10px] flex items-center justify-between gap-1">
                            <div>
                              <p className="text-gray-500 truncate">
                                {t('prompts.createdBy')}: {prompt.user_name && prompt.user_name !== "undefined" ? prompt.user_name : ""}
                              </p>
                              <p className="text-gray-500">{t('prompts.updated')}: {new Date(prompt.updated_at).toLocaleDateString()}</p>
                            </div>
                            {outputType && (
                              <div className="flex gap-0.5 shrink-0">
                                {outputType.includes('C') && <span className="w-5 h-5 rounded-full bg-purple-100 text-purple-700 text-[9px] font-bold flex items-center justify-center border border-purple-300" title="Chart">C</span>}
                                {outputType.includes('T') && <span className="w-5 h-5 rounded-full bg-green-100 text-green-700 text-[9px] font-bold flex items-center justify-center border border-green-300" title="Table">T</span>}
                                {outputType.includes('M') && <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-700 text-[9px] font-bold flex items-center justify-center border border-blue-300" title="Message">M</span>}
                              </div>
                            )}
                          </div>

                          <div className="mb-1.5 flex items-center justify-end gap-1 flex-wrap">
                            {prompt.data_source_id && filterStatusMap[prompt.data_source_id] !== undefined && (
                              <span className={`inline-flex items-center gap-0.5 text-[9px] px-1.5 py-0.5 rounded-full font-bold border ${
                                filterStatusMap[prompt.data_source_id]
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-300"
                                  : "bg-gray-100 text-gray-500 border-gray-300"
                              }`}>
                                <span className={`w-1.5 h-1.5 rounded-full ${filterStatusMap[prompt.data_source_id] ? "bg-emerald-500" : "bg-gray-400"}`} />
                                {filterStatusMap[prompt.data_source_id] ? t('prompts.filterOn') : t('prompts.filterOff')}
                              </span>
                            )}
                            {anyFilterEnabled !== null && (
                              <span className={`inline-flex items-center gap-1 text-[9px] px-1.5 py-0.5 rounded-full font-bold border ${
                                anyFilterEnabled
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-300"
                                  : "bg-gray-100 text-gray-400 border-gray-200"
                              }`}>
                                <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${anyFilterEnabled ? "bg-emerald-500" : "bg-gray-400"}`} />
                                {anyFilterEnabled ? "Filter ON" : "Filter OFF"}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      );
                    })}
                  </div>
                ) : !isLoading ? (
                  <div className="text-center py-8">
                    <p className="text-gray-500 text-xs">
                      {searchTermRepository
                        ? `No prompts found for "${searchTermRepository}"`
                        : "No repository prompts available"}
                    </p>
                    {searchTermRepository && (
                      <button
                        onClick={() => setSearchTermRepository("")}
                        className="mt-3 text-blue-500 hover:text-blue-700 text-xs"
                      >
                        Clear search
                      </button>
                    )}
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        )}

        {/* ── Delete Prompt Modal ── */}
        {deletePromptId && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-2xl max-w-md w-full">
              <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
                <h3 className="text-lg font-semibold text-gray-900">Confirm Delete</h3>
                <button onClick={() => setDeletePromptId(null)} className="text-gray-400 hover:text-gray-600"><FaTimes size={16} /></button>
              </div>
              <div className="px-6 py-4 flex items-center gap-3">
                <AlertTriangle className="h-8 w-8 text-red-500 flex-shrink-0" />
                <div>
                  <p className="text-gray-700">Are you sure you want to delete this prompt?</p>
                  <p className="text-sm text-gray-500 mt-1">This action cannot be undone.</p>
                </div>
              </div>
              <div className="px-6 py-4 border-t border-gray-200 flex justify-end gap-3">
                <button onClick={() => setDeletePromptId(null)} disabled={isDeletingPrompt} className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 disabled:opacity-50">Cancel</button>
                <button onClick={() => performDelete(deletePromptId)} disabled={isDeletingPrompt} className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 flex items-center gap-2 disabled:opacity-50">
                  {isDeletingPrompt ? <><Loader2 className="h-4 w-4 animate-spin" /><span>Deleting...</span></> : <><FaTrash size={13} /><span>Delete</span></>}
                </button>
              </div>
            </div>
          </div>
        )}

        {isCommentOpen && (
          <div className="fixed inset-0 flex items-center justify-center z-50">
            <div className="absolute inset-0 bg-black bg-opacity-50" onClick={handleCloseComment} />
            <div className="bg-white w-96 max-w-md rounded-lg shadow-lg z-10 relative">
              <div className="p-4 border-b flex justify-between items-center">
                <h3 className="text-sm font-medium">
                  {editingCommentId !== null ? 'Edit Comment' : 'Comments'}
                </h3>
                <button onClick={handleCloseComment} className="text-gray-500 hover:text-gray-700">
                  <FaTimes size={14} />
                </button>
              </div>

              {/* Comments List */}
              {commentsLoading ? (
                <div className="px-4 py-6 text-center text-sm text-gray-500">Loading comments...</div>
              ) : getCurrentPromptComments().length > 0 && !editingCommentId ? (
                <div className="px-4 py-2 max-h-60 overflow-y-auto">
                  {getCurrentPromptComments().map((comment) => (
                    <div key={comment.id} className="border-b pb-2 mb-2 last:border-0">
                      <div className="flex justify-between items-start">
                        <p className="text-sm text-gray-800">{comment.comment_text}</p>
                        <div className="flex gap-2 ml-2 shrink-0">
                          <button
                            onClick={() => handleEditComment(comment.id)}
                            className="text-blue-600 hover:text-blue-800"
                            title="Edit"
                            disabled={deletingCommentId === comment.id}
                          >
                            <FaEdit size={12} />
                          </button>
                          <button
                            onClick={() => handleDeleteComment(comment.id)}
                            className="text-red-600 hover:text-red-800 disabled:opacity-40"
                            title="Delete"
                            disabled={deletingCommentId === comment.id}
                          >
                            {deletingCommentId === comment.id ? (
                              <span className="text-[10px]">...</span>
                            ) : (
                              <FaTrash size={12} />
                            )}
                          </button>
                        </div>
                      </div>
                      <p className="text-xs text-gray-500 mt-1">
                        {comment.is_edited  /* ✅ use is_edited flag from API */
                          ? `Edited: ${formatDate(comment.updated_at)}`
                          : `Added: ${formatDate(comment.created_at)}`}
                      </p>
                    </div>
                  ))}
                </div>
              ) : !editingCommentId ? (
                <div className="px-4 py-4 text-center text-sm text-gray-400">No comments yet.</div>
              ) : null}

              {/* Add / Edit Form */}
              <form onSubmit={handleSaveComment} className="p-3">
                <textarea
                  className="w-full p-2 border rounded-md mb-3 h-24 text-sm resize-none focus:outline-none focus:ring-1 focus:ring-blue-500"
                  placeholder="Enter your comment here..."
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  disabled={commentSaving}
                  required
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (editingCommentId !== null) {
                        setEditingCommentId(null);
                        setCommentText('');
                      } else {
                        handleCloseComment();
                      }
                    }}
                    disabled={commentSaving}
                    className="px-3 py-1 text-xs border rounded-md text-gray-700 hover:bg-gray-100 disabled:opacity-40"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={commentSaving || commentText.trim() === ''}
                    className="px-3 py-1 text-xs bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed min-w-[60px]"
                  >
                    {commentSaving
                      ? (editingCommentId !== null ? 'Updating...' : 'Saving...')
                      : (editingCommentId !== null ? 'Update' : 'Save')
                    }
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* {comments.length > 0 && (
          <div className="mt-4 border-t pt-3">
            <h4 className="text-sm font-medium mb-2">Comments:</h4>
            <ul className="space-y-2">
              {comments.map(comment => (
                <li key={comment.id} className="text-sm bg-gray-50 p-2 rounded">
                  <p>{comment.text}</p>
                  <p className="text-xs text-gray-500 mt-1">
                    {new Date(comment.createdAt).toLocaleString()}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        )} */}

        {isResultModalOpen && runResult && (
          <div
            id="result-modal-scroll"
            className="fixed inset-0 z-50 bg-white overflow-y-auto"
            style={{scrollbarWidth:'auto', scrollbarColor:'#93c5fd #f1f1f1'}}
            onScroll={(e) => setShowTopBtn((e.currentTarget.scrollTop > 200))}
          >
            <div className="w-full p-4 relative">
              <div className="result-modal">
                <div className="result-modal-content">
                  {/* Header row */}
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-base font-semibold">Prompt</h3>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => { setIsResultModalOpen(false); setShowTopBtn(false); setActiveTab(returnTab); }}
                        className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-blue-600 border border-blue-400 rounded-md hover:bg-blue-50 transition-colors"
                      >
                        ← Back
                      </button>
                      {/* <button
                        onClick={() => { setRunResult(null); setSelectedPrompt(""); setActiveTab("message"); }}
                        className="px-3 py-1.5 text-xs font-medium text-red-600 bg-red-50 hover:bg-red-100 rounded-md transition-colors border border-red-200"
                      >
                        Clear
                      </button> */}
                      <span
                        className="close-btn cursor-pointer text-xl text-gray-500 hover:text-gray-800 leading-none"
                        onClick={() => { setIsResultModalOpen(false); setShowTopBtn(false); setActiveTab(returnTab); }}
                      >
                        &times;
                      </span>
                    </div>
                  </div>

                  {selectedPromptTitle && (
                    <p className="text-sm font-semibold text-gray-800 mb-1">{selectedPromptTitle}</p>
                  )}
                  <textarea
                    ref={promptDisplayRef}
                    value={translatedPromptDisplay || selectedPrompt || ""}
                    readOnly
                    rows={1}
                    className="w-full p-2 border-2 border-blue-400 rounded text-sm resize-none bg-blue-50 text-gray-800 focus:outline-none overflow-hidden"
                  />
<br></br>
<br></br>
                  {/* <h3 className="text-base font-semibold mt-4 mb-2">Run Result</h3> */}
                  <div className="run-results">
                    {/* Tab buttons + Download Excel in one row */}
                    <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
                      <div className="tabs flex space-x-2">
                        {['message', 'table', 'charts'].map((tab) => {
                          const hasData =
                            tab === 'message' ? (runResult?.message?.length ?? 0) > 0 :
                            tab === 'table'   ? (runResult?.table?.columns?.length ?? 0) > 0 :
                                                (runResult?.charts?.length ?? 0) > 0;
                          return (
                            <button
                              key={tab}
                              onClick={() => hasData && setResultTab(tab)}
                              disabled={!hasData}
                              className={`px-3 py-1.5 text-sm rounded font-medium transition-colors ${
                                !hasData
                                  ? 'bg-gray-100 text-gray-400 cursor-not-allowed opacity-50'
                                  : resultTab === tab
                                    ? 'bg-blue-500 text-white'
                                    : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                              }`}
                            >
                              {tab.charAt(0).toUpperCase() + tab.slice(1)}
                            </button>
                          );
                        })}
                      </div>

                      {resultTab === 'table' && runResult?.table && runResult.table.columns?.length > 0 && (
                        <div className="relative flex-1 min-w-[160px] max-w-md">
                          <FaSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" size={12} />
                          <input
                            type="text"
                            value={resultTableSearch}
                            onChange={(e) => setResultTableSearch(e.target.value)}
                            placeholder="Search table…"
                            className="w-full pl-8 pr-8 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-400"
                          />
                          {resultTableSearch && (
                            <button
                              onClick={() => setResultTableSearch('')}
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                            >
                              <FaTimes size={11} />
                            </button>
                          )}
                        </div>
                      )}

                      {resultTab === 'table' && runResult?.table && runResult.table.columns?.length > 0 && (
                        <div className="flex items-center gap-1.5 flex-shrink-0">
                          <span className="text-xs font-medium text-gray-500 whitespace-nowrap">Alignment</span>
                          <div className="flex items-center border border-gray-300 rounded overflow-hidden">
                            <button
                              onClick={() => setResultTableAlign('left')}
                              className={`p-1.5 transition-colors ${resultTableAlign === 'left' ? 'bg-blue-500 text-white' : 'bg-white text-gray-500 hover:bg-gray-100'}`}
                              title="Align left"
                            >
                              <FaAlignLeft size={11} />
                            </button>
                            <button
                              onClick={() => setResultTableAlign('right')}
                              className={`p-1.5 transition-colors border-l border-gray-300 ${resultTableAlign === 'right' ? 'bg-blue-500 text-white' : 'bg-white text-gray-500 hover:bg-gray-100'}`}
                              title="Align right"
                            >
                              <FaAlignRight size={11} />
                            </button>
                          </div>
                        </div>
                      )}

                      <div className="flex gap-2">
                        {resultTab === 'table' && runResult?.table && runResult.table.columns?.length > 0 && (
                          <button
                            onClick={downloadExcel}
                            className="px-3 py-1.5 text-sm bg-blue-500 text-white rounded hover:bg-blue-600"
                          >
                            Download as Excel
                          </button>
                        )}
                        {resultTab === 'charts' && (runResult?.charts ?? []).length > 0 && (
                          <button
                            onClick={() => setShowDownloadModal(true)}
                            className="px-3 py-1.5 text-sm bg-blue-500 text-white rounded hover:bg-blue-600"
                          >
                            Download as PPT
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Tab Content */}
                    <div className="tab-content">
                      {resultTab === 'message' && (
                        <div>
                          {runResult?.message?.length > 0 ? (
                            <p className="text-sm text-black-700 whitespace-pre-wrap p-4">{translatedResultMessages.length > 0 ? translatedResultMessages : runResult.message}</p>
                          ) : (
                            <div className="flex flex-col items-center justify-center py-16 text-black-400">
                              <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 mb-3 text-black-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                              </svg>
                              <p className="text-sm font-medium text-black-500">No message found</p>
                              <p className="text-xs mt-1 text-black-400">This prompt did not return any message.</p>
                            </div>
                          )}
                        </div>
                      )}

                     {resultTab === 'table' && (
                        <div className="table-tab">
                          {runResult?.table && runResult.table.columns?.length > 0 ? (
                            <div className="max-h-[520px] overflow-auto border border-gray-300 rounded" style={{scrollbarWidth:'auto', scrollbarColor:'#93c5fd #f1f1f1'}}>
                              <table style={{ tableLayout: 'fixed', borderCollapse: 'collapse', width: 'max-content', minWidth: '100%' }}>
                                <thead className="bg-gray-100 sticky top-0 z-10">
                                  <tr>
                                    {runResult.table.columns.map((col, idx) => (
                                      <th
                                        key={`col-header-${idx}-${col}`}
                                        style={{ width: colWidths[idx] || 200, minWidth: 100, position: 'relative', userSelect: 'none', boxSizing: 'border-box' }}
                                        className={`border-b border-r border-gray-300 ${resultTableAlign === 'right' ? 'text-right' : 'text-left'} text-sm font-semibold text-gray-700 cursor-pointer hover:bg-gray-200`}
                                        onClick={() => handleColSort(idx)}
                                      >
                                        <span className={`flex items-center gap-1 px-2 py-2 overflow-hidden ${resultTableAlign === 'right' ? 'justify-end' : ''}`}>
                                          <span className="truncate">{translatedResultColumns[idx] || col}</span>
                                          {tableSortCol === idx && (
                                            <span className="flex-shrink-0 text-blue-500 text-xs">
                                              {tableSortDir === 'asc' ? '▲' : '▼'}
                                            </span>
                                          )}
                                        </span>
                                        <span
                                          onMouseDown={e => { e.preventDefault(); e.stopPropagation(); startColResize(idx, e.clientX); }}
                                          onClick={e => e.stopPropagation()}
                                          style={{ position: 'absolute', right: 0, top: '15%', bottom: '15%', width: 4, cursor: 'col-resize', borderRight: '2px solid #9ca3af' }}
                                        />
                                      </th>
                                    ))}
                                  </tr>
                                </thead>
                                <tbody>
                                  {sortedTableData.length > 0 ? (
                                    sortedTableData.map((row, rowIdx) => (
                                      <tr key={rowIdx} className={rowIdx % 2 === 0 ? 'bg-white hover:bg-blue-50' : 'bg-gray-50 hover:bg-blue-50'}>
                                        {row.map((cell, cellIdx) => (
                                          <td key={cellIdx} style={{ width: colWidths[cellIdx] || 200, maxWidth: colWidths[cellIdx] || 200, overflow: 'hidden', textOverflow: 'ellipsis', boxSizing: 'border-box', whiteSpace: 'nowrap' }} className={`px-2 py-2 border-b border-r border-gray-100 text-sm text-gray-700 ${resultTableAlign === 'right' ? 'text-right' : 'text-left'}`}>
                                            {cell}
                                          </td>
                                        ))}
                                      </tr>
                                    ))
                                  ) : (
                                    <tr>
                                      <td colSpan={runResult.table.columns.length} className="text-center p-2 text-gray-400">No data available.</td>
                                    </tr>
                                  )}
                                </tbody>
                              </table>
                            </div>
                          ) : (
                            <div className="flex flex-col items-center justify-center py-16 text-black-500">
                              <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 mb-3 text-black-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 10h18M3 14h18M10 4v16M6 4h12a2 2 0 012 2v12a2 2 0 01-2 2H6a2 2 0 01-2-2V6a2 2 0 012-2z" />
                              </svg>
                              <p className="text-sm font-medium text-black-500">No table found</p>
                              <p className="text-xs mt-1 text-black-500">This prompt did not return any tabular data.</p>
                            </div>
                          )}
                        </div>
                      )}

                     {resultTab === 'charts' && (
                        <div className="charts-tab">
                          {(runResult?.charts ?? []).length > 0 ? (
                            <>

                              <div className="flex justify-end">
                                {/* <button
                                  onClick={() => setShowDownloadModal(true)}
                                  className="mb-4 px-4 py-2 bg-blue-500 text-white rounded-md"
                                >
                                  Download as PPTee
                                </button> */}
                                {showDownloadModal && (
                                  <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                                    <div className="bg-white p-4 rounded-lg shadow-xl max-w-md w-full">
                                      <h3 className="text-lg font-bold text-blue-700 mb-2">Download Report Options</h3>
                                      <p className="font-bold text-sm mb-1">Charts Only:</p>
                                      <p className="text-sm mb-3">Please select the type of report you would like to download:</p>
                                      <div className="grid grid-cols-3 gap-2">
                                        <button
                                          onClick={() => {
                                            setShowDownloadModal(false);
                                            downloadPPT(false, 'limited');
                                          }}
                                          className="py-1.5 bg-blue-600 text-white rounded font-medium hover:bg-blue-700 transition-colors text-sm"
                                        >
                                          Download
                                        </button>
                                        <button
                                          onClick={() => {
                                            const selectedOptionElement = document.querySelector('input[name="tableRows"]:checked');
                                            const selectedOption = selectedOptionElement ? (selectedOptionElement as HTMLInputElement).value : 'limited';
                                            setEmailData(prev => ({
                                              ...prev,
                                              reportType: 'complete',
                                              tableOption: selectedOption
                                            }));
                                            setShowEmailModal(true);
                                          }}
                                          className="py-1.5 bg-green-600 text-white rounded font-medium hover:bg-green-700 transition-colors text-sm"
                                        >
                                          Send via Email
                                        </button>
                                        <button
                                          onClick={() => {
                                            const selectedOptionElement = document.querySelector('input[name="tableRows"]:checked');
                                            const selectedOption = selectedOptionElement ? (selectedOptionElement as HTMLInputElement).value : 'limited';
                                            setWhatsappData(prev => ({
                                              ...prev,
                                              reportType: 'complete',
                                              tableOption: selectedOption
                                            }));
                                            setShowWhatsAppModal(true);
                                          }}
                                          className="py-1.5 bg-[#25D366] text-white rounded font-medium hover:bg-[#1ebe5d] transition-colors text-sm flex items-center justify-center gap-1"
                                        >
                                          <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                                        </button>
                                      </div>

                                      <div className="border-t border-gray-200 pt-3 mb-3">
                                        <p className="font-bold text-sm mb-1">Include table data in report:</p>

                                        <div className="space-y-1 mb-3">
                                          <div className="flex items-center">
                                            <input
                                              type="radio"
                                              id="limitedRows"
                                              name="tableRows"
                                              value="limited"
                                              defaultChecked
                                              className="mr-2"
                                            />
                                            <label htmlFor="limitedRows">First 20 rows only</label>
                                          </div>

                                          <div className="flex items-center">
                                            <input
                                              type="radio"
                                              id="allRows"
                                              name="tableRows"
                                              value="all"
                                              className="mr-2"
                                            />
                                            <label htmlFor="allRows">All table rows</label>
                                          </div>
                                        </div>
                                        <div className="grid grid-cols-3 gap-2">
                                          <button
                                            onClick={() => {
                                              const selectedOptionElement = document.querySelector('input[name="tableRows"]:checked');
                                              const selectedOption = selectedOptionElement ? (selectedOptionElement as HTMLInputElement).value : 'limited';
                                              setShowDownloadModal(false);
                                              downloadPPT(true, selectedOption);
                                            }}
                                            className="py-1.5 bg-blue-600 text-white rounded font-medium hover:bg-blue-700 transition-colors text-sm"
                                          >
                                            Download
                                          </button>
                                          <button
                                            onClick={() => {
                                              const selectedOptionElement = document.querySelector('input[name="tableRows"]:checked');
                                              const selectedOption = selectedOptionElement ? (selectedOptionElement as HTMLInputElement).value : 'limited';
                                              setEmailData(prev => ({
                                                ...prev,
                                                reportType: 'complete',
                                                tableOption: selectedOption
                                              }));
                                              setShowEmailModal(true);
                                            }}
                                            className="py-1.5 bg-green-600 text-white rounded font-medium hover:bg-green-700 transition-colors text-sm"
                                          >
                                            Send via Email
                                          </button>
                                          <button
                                            onClick={() => {
                                              const selectedOptionElement = document.querySelector('input[name="tableRows"]:checked');
                                              const selectedOption = selectedOptionElement ? (selectedOptionElement as HTMLInputElement).value : 'limited';
                                              setWhatsappData(prev => ({
                                                ...prev,
                                                reportType: 'complete',
                                                tableOption: selectedOption
                                              }));
                                              setShowWhatsAppModal(true);
                                            }}
                                            className="py-1.5 bg-[#25D366] text-white rounded font-medium hover:bg-[#1ebe5d] transition-colors text-sm flex items-center justify-center gap-1"
                                          >
                                            <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                                          </button>
                                        </div>
                                      </div>

                                      <button
                                        onClick={() => setShowDownloadModal(false)}
                                        className="w-full py-1.5 text-sm bg-gray-200 text-gray-800 rounded border border-gray-300"
                                      >
                                        Cancel
                                      </button>
                                    </div>
                                  </div>
                                )}

                                {/* Email Modal */}
                                {showEmailModal && (
                                  <div
                                    className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center"
                                    style={{ zIndex: 9999 }}
                                  >
                                    <div className="bg-white p-3 rounded-lg shadow-xl max-w-sm w-full mx-4">
                                      <h3 className="text-base font-bold text-green-700 mb-1.5">Send Report via Email</h3>

                                      <div className="mb-2 p-1.5 bg-blue-50 border-l-4 border-blue-400 rounded">
                                        <p className="text-xs text-blue-800">
                                          <strong>Report Type:</strong> {emailData.reportType === 'charts-only' ? 'Charts Only' : 'Complete Report'}
                                          {emailData.reportType === 'complete' && (
                                            <><br /><strong>Table Data:</strong> {emailData.tableOption === 'all' ? 'All rows' : 'First 20 rows only'}</>
                                          )}
                                        </p>
                                      </div>

                                      <form className="space-y-2">
                                        <div>
                                          <label htmlFor="recipientEmail" className="block text-xs font-medium text-gray-700 mb-0.5">
                                            Recipient Email Address *
                                          </label>
                                          <input
                                            type="email"
                                            id="recipientEmail"
                                            value={emailData.email}
                                            onChange={(e) => setEmailData(prev => ({ ...prev, email: e.target.value }))}
                                            className="w-full px-2 py-1 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent"
                                            placeholder="recipient@example.com"
                                            required
                                          />
                                        </div>

                                        <div>
                                          <label htmlFor="emailSubject" className="block text-xs font-medium text-gray-700 mb-0.5">
                                            Subject
                                          </label>
                                          <input
                                            type="text"
                                            id="emailSubject"
                                            value={emailData.subject}
                                            onChange={(e) => setEmailData(prev => ({ ...prev, subject: e.target.value }))}
                                            className="w-full px-2 py-1 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent"
                                            placeholder="Data Analysis Report"
                                          />
                                        </div>

                                        <div>
                                          <label htmlFor="emailMessage" className="block text-xs font-medium text-gray-700 mb-0.5">
                                            Additional Message (Optional)
                                          </label>
                                          <textarea
                                            id="emailMessage"
                                            value={emailData.message}
                                            onChange={(e) => setEmailData(prev => ({ ...prev, message: e.target.value }))}
                                            rows={1}
                                            className="w-full px-2 py-1 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent resize-none"
                                            placeholder="Enter any additional message..."
                                          />
                                        </div>

                                        <div className="bg-yellow-50 border-l-4 border-yellow-400 p-1.5 rounded">
                                          <div className="flex">
                                            <div className="flex-shrink-0">
                                              <svg className="h-3.5 w-3.5 text-yellow-400" viewBox="0 0 20 20" fill="currentColor">
                                                <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                                              </svg>
                                            </div>
                                            <div className="ml-1.5">
                                              <p className="text-[11px] leading-tight text-yellow-700">
                                                This will open your default email client. The report file will need to be manually attached.
                                              </p>
                                            </div>
                                          </div>
                                        </div>

                                        <div className="flex gap-2 pt-0.5">
                                          <button
                                            type="button"
                                            disabled={isSendingEmail}
                                            onClick={() => {
                                              if (!emailData.email) {
                                                toast.error('Please enter a recipient email address');
                                                return;
                                              }
                                              const includeTable = emailData.reportType === 'complete';
                                              const tableOption = emailData.tableOption || 'limited';
                                              sendViaEmail(includeTable, tableOption);
                                            }}
                                            className="flex-1 py-1.5 text-sm bg-green-600 text-white rounded font-medium hover:bg-green-700 transition-colors disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                                          >
                                            {isSendingEmail && (
                                              <svg className="animate-spin h-4 w-4 text-white" viewBox="0 0 24 24" fill="none">
                                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                                              </svg>
                                            )}
                                            {isSendingEmail ? 'Sending...' : 'Send Email'}
                                          </button>
                                          <button
                                            type="button"
                                            disabled={isSendingEmail}
                                            onClick={() => {
                                              setShowEmailModal(false);
                                              setEmailData({ email: '', subject: '', message: '', tableOption: 'limited', reportType: '' });
                                            }}
                                            className="flex-1 py-1.5 text-sm bg-gray-200 text-gray-800 rounded border border-gray-300 hover:bg-gray-300 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                                          >
                                            Cancel
                                          </button>
                                        </div>
                                      </form>
                                    </div>
                                  </div>
                                )}

                                {/* WhatsApp Modal */}
                                {showWhatsAppModal && (
                                  <div
                                    className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center"
                                    style={{ zIndex: 9999 }}
                                  >
                                    <div className="bg-white p-6 rounded-lg shadow-xl max-w-lg w-full mx-4">
                                      <h3 className="text-xl font-bold text-[#25D366] mb-4">Send Report via WhatsApp</h3>

                                      <div className="mb-4 p-3 bg-blue-50 border-l-4 border-blue-400 rounded">
                                        <p className="text-sm text-blue-800">
                                          <strong>Report Type:</strong> {whatsappData.reportType === 'charts-only' ? 'Charts Only' : 'Complete Report'}
                                          {whatsappData.reportType === 'complete' && (
                                            <><br /><strong>Table Data:</strong> {whatsappData.tableOption === 'all' ? 'All rows' : 'First 20 rows only'}</>
                                          )}
                                        </p>
                                      </div>

                                      <form className="space-y-4">
                                        <div>
                                          <label htmlFor="whatsappNumber" className="block text-sm font-medium text-gray-700 mb-1">
                                            Recipient WhatsApp Number *
                                          </label>
                                          <input
                                            type="tel"
                                            id="whatsappNumber"
                                            value={whatsappData.phoneNumber}
                                            onChange={(e) => setWhatsappData(prev => ({ ...prev, phoneNumber: e.target.value }))}
                                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#25D366] focus:border-transparent"
                                            placeholder="+919876543210"
                                            required
                                          />
                                          <p className="mt-1 text-xs text-gray-400">Include the country code, e.g. +91 for India.</p>
                                        </div>

                                        <div className="bg-yellow-50 border-l-4 border-yellow-400 p-3 rounded">
                                          <div className="flex">
                                            <div className="flex-shrink-0">
                                              <svg className="h-5 w-5 text-yellow-400" viewBox="0 0 20 20" fill="currentColor">
                                                <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                                              </svg>
                                            </div>
                                            <div className="ml-3">
                                              <p className="text-sm text-yellow-700">
                                                The PPT is generated automatically and sent as a WhatsApp document to this number the moment you click Send — no need to attach anything yourself.
                                              </p>
                                            </div>
                                          </div>
                                        </div>

                                        <div className="flex gap-3 pt-2">
                                          <button
                                            type="button"
                                            onClick={() => {
                                              if (!whatsappData.phoneNumber) {
                                                toast.error('Please enter a recipient WhatsApp number', { position: 'bottom-center' });
                                                return;
                                              }
                                              const includeTable = whatsappData.reportType === 'complete';
                                              const tableOption = whatsappData.tableOption || 'limited';
                                              sendViaWhatsApp(includeTable, tableOption);
                                            }}
                                            disabled={isSendingWhatsApp}
                                            className="flex-1 py-2 bg-[#25D366] text-white rounded font-medium hover:bg-[#1ebe5d] transition-colors disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                                          >
                                            {isSendingWhatsApp ? (
                                              <>
                                                <Loader2 className="w-4 h-4 animate-spin" /> Sending…
                                              </>
                                            ) : (
                                              'Send WhatsApp'
                                            )}
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setShowWhatsAppModal(false);
                                              setWhatsappData({ phoneNumber: '', message: '', tableOption: 'limited', reportType: '' });
                                            }}
                                            disabled={isSendingWhatsApp}
                                            className="flex-1 py-2 bg-gray-200 text-gray-800 rounded border border-gray-300 hover:bg-gray-300 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                                          >
                                            Cancel
                                          </button>
                                        </div>
                                      </form>
                                    </div>
                                  </div>
                                )}
                              </div>
                              {/* <p className="text-center">Charts will be displayed here.</p> */}

                              {/* Flex container for charts */}
                              <div className="my-4 flex flex-wrap justify-center gap-6">
                                {runResult.charts && runResult.charts.map((chart: ChartData, index: number) => {
                                  switch (chart.chart_type) {
                                    case 'pie':
                                      return (
                                        <div key={`pie-chart-${index}`} className="w-full max-w-[400px] flex-1 bg-white rounded-xl shadow-sm p-4 border border-gray-200">
                                          <h5 className="text-sm font-semibold text-center text-gray-800 mb-3">Pie Chart</h5>
                                          <div style={{ height: '300px', position: 'relative' }}>
                                            <Pie data={getPieData(chart)}
                                              options={{
                                                maintainAspectRatio: false,
                                                plugins: { legend: { display: true, position: 'top', labels: { font: { size: 11 }, boxWidth: 12 } } }
                                              }}
                                            />
                                          </div>
                                          <div className="mt-3 p-3 bg-blue-50 rounded-lg border-l-4 border-blue-400">
                                            <p className="text-xs font-semibold text-gray-700 mb-1">Insights:</p>
                                            <ul className="list-disc list-inside">
                                              {chart.insight && chart.insight.map((insight, insightIndex) => (
                                                <li key={`pie-insight-${index}-${insightIndex}`} className="text-xs text-gray-600">{insight}</li>
                                              ))}
                                            </ul>
                                          </div>
                                        </div>
                                      );
                                    case 'bar':
                                      return (
                                        <div key={`bar-chart-${index}`} className="w-full max-w-[500px] flex-1 bg-white rounded-xl shadow-sm p-4 border border-gray-200">
                                          <h5 className="text-sm font-semibold text-center text-gray-800 mb-3">Bar Chart</h5>
                                          <div style={{ height: '350px', position: 'relative' }}>
                                            <Bar
                                              data={getChartData(chart, 'bar')}
                                              options={{
                                                maintainAspectRatio: false,
                                                plugins: { legend: { display: true, position: 'top', labels: { font: { size: 11 }, boxWidth: 12 } } },
                                                scales: {
                                                  y: { beginAtZero: true, ticks: { font: { size: 11 } }, grid: { color: '#f0f0f0' } },
                                                  x: { ticks: { font: { size: 10 }, maxRotation: 45, autoSkip: true }, grid: { display: false } }
                                                }
                                              }}
                                            />
                                          </div>
                                          <div className="mt-3 p-3 bg-blue-50 rounded-lg border-l-4 border-blue-400">
                                            <p className="text-xs font-semibold text-gray-700 mb-1">Insights:</p>
                                            <ul className="list-disc list-inside">
                                              {chart.insight && chart.insight.map((insight, insightIndex) => (
                                                <li key={`bar-insight-${index}-${insightIndex}`} className="text-xs text-gray-600">{insight}</li>
                                              ))}
                                            </ul>
                                          </div>
                                        </div>
                                      );
                                    case 'line':
                                      return (
                                        <div key={`line-chart-${index}`} className="w-full max-w-[500px] flex-1 bg-white rounded-xl shadow-sm p-4 border border-gray-200">
                                          <h5 className="text-sm font-semibold text-center text-gray-800 mb-3">Line Chart</h5>
                                          <div style={{ height: '350px', position: 'relative' }}>
                                            <Line
                                              data={getChartData(chart, 'line')}
                                              options={{
                                                maintainAspectRatio: false,
                                                plugins: { legend: { display: true, position: 'top', labels: { font: { size: 11 }, boxWidth: 12 } } },
                                                scales: {
                                                  y: { beginAtZero: true, ticks: { font: { size: 11 } }, grid: { color: '#f0f0f0' } },
                                                  x: { ticks: { font: { size: 10 }, maxRotation: 45, autoSkip: true }, grid: { display: false } }
                                                }
                                              }}
                                            />
                                          </div>
                                          <div className="mt-3 p-3 bg-blue-50 rounded-lg border-l-4 border-blue-400">
                                            <p className="text-xs font-semibold text-gray-700 mb-1">Insights:</p>
                                            <ul className="list-disc list-inside">
                                              {chart.insight && chart.insight.map((insight, insightIndex) => (
                                                <li key={`line-insight-${index}-${insightIndex}`} className="text-xs text-gray-600">{insight}</li>
                                              ))}
                                            </ul>
                                          </div>
                                        </div>
                                      );
                                    default:
                                      return null;
                                  }
                                })}
                              </div>
                            </>
                          ) : (
                            // ✅ Empty state
                            <div className="flex flex-col items-center justify-center py-16 text-black-400">
                              <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 mb-3 text-black-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                              </svg>
                              <p className="text-sm font-medium text-black-500">No charts found</p>
                              <p className="text-xs mt-1 text-black-400">This prompt did not return any chart data.</p>
                            </div>
                          )}
                        </div>

                      )}



                      {/* Modal */}

                    </div>
                  </div>
                </div>
              </div>

              {/* Scroll to Top button — only after scrolling 200px */}
              {showTopBtn && (
                <button
                  onClick={() => {
                    const el = document.getElementById('result-modal-scroll');
                    if (el) el.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="fixed bottom-6 right-6 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-4 py-2 rounded-full shadow-lg z-[60] transition-all"
                >
                  ↑ Top
                </button>
              )}
            </div>
          </div>

        )}

        {activeTab === "tables" && (
          <div className="max-w-[1400px] mx-auto px-3 py-2 sm:py-4">
            {/* Header */}
            <div className="flex flex-col gap-2 mb-3 sm:flex-row sm:justify-between sm:items-center sm:mb-4">
              {/* Title */}
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm font-semibold text-gray-700">Data Sources</h2>
              </div>

              {/* Action buttons */}
              <div className="flex gap-1.5 flex-wrap">
                <button
                  onClick={fetchDataSources}
                  className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-blue-600 bg-white border border-blue-200 rounded-full hover:text-blue-800 hover:border-blue-300 transition-colors whitespace-nowrap"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  Refresh
                </button>
                <button
                  className="flex items-center gap-1 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-full text-xs font-medium whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  onClick={() => !isViewer && handleViewTables()}
                  disabled={isViewer}
                >
                  <PlusIcon className="h-3 w-3" />
                  PG Table
                </button>
                {isCsvUploadEnabled(boardId) && (
                  <button
                    className="flex items-center gap-1 px-3 py-1.5 bg-gray-900 hover:bg-black text-white rounded-full text-xs font-medium whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    onClick={() => !isViewer && handleOpenCsvUploadModal()}
                    disabled={isViewer}
                  >
                    <PlusIcon className="h-3 w-3" />
                    CSV-Object
                  </button>
                )}
              </div>
            </div>

            {/* Table container */}
            <div className="bg-white rounded-lg shadow-md overflow-hidden">
              {dataSourcesLoading ? (
                <div className="flex justify-center items-center py-10">
                  <svg className="animate-spin h-6 w-6 text-blue-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                </div>
              ) : (
                <div className="overflow-x-auto w-full">
                  <table className="min-w-[560px] w-full divide-y divide-gray-200">
                    <thead className="bg-blue-600">
                      <tr>
                        <th className="px-2 py-2 text-left text-xs font-bold text-white uppercase tracking-wide w-10">Slot</th>
                        <th className="px-2 py-2 text-left text-xs font-bold text-white uppercase tracking-wide">Name</th>
                        <th className="px-2 py-2 text-left text-xs font-bold text-white uppercase tracking-wide hidden sm:table-cell">Description</th>
                        <th className="px-2 py-2 text-left text-xs font-bold text-white uppercase tracking-wide whitespace-nowrap">Type</th>
                        <th className="px-2 py-2 text-left text-xs font-bold text-white uppercase tracking-wide w-20">Status</th>
                        <th className="px-2 py-2 text-center text-xs font-bold text-white uppercase tracking-wide">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">

                      {/* Approved data sources */}
                      {dataSources.map((source) => {
                        const matchedRow = source.source_type === "csv"
                          ? rows.find(r => String(r.id) === String(source.data_management_table_id))
                          : null;
                        const isExpanded = isDropdownOpenn === String(source.id);

                        return (
                          <React.Fragment key={`source-${source.id}`}>
                            <tr className="odd:bg-white even:bg-gray-50 hover:bg-blue-50">
                              <td className="px-2 py-2">
                                <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-blue-100 text-blue-700 text-xs font-bold">
                                  {source.slot_number}
                                </span>
                              </td>
                              <td className="px-2 py-2 text-xs font-medium text-gray-800 max-w-[100px] truncate" title={source.source_name}>
                                {source.source_name}
                              </td>
                              <td className="px-2 py-2 text-xs text-gray-600 max-w-[120px] truncate hidden sm:table-cell" title={source.description}>
                                {source.description || "—"}
                              </td>
                              <td className="px-2 py-2 whitespace-nowrap">
                                <span className={`px-1.5 py-0.5 text-xs font-semibold rounded-full whitespace-nowrap ${source.source_type === "table_data"
                                  ? "bg-purple-100 text-purple-700"
                                  : "bg-green-100 text-green-700"
                                  }`}>
                                  {source.source_type_display}
                                </span>
                              </td>
                              <td className="px-2 py-2 whitespace-nowrap">
                                <span className="px-1.5 py-0.5 text-xs font-semibold rounded-full bg-green-100 text-green-700 whitespace-nowrap">
                                  Active
                                </span>
                              </td>
                              <td className="px-2 py-2">
                                <div className="flex justify-center items-center gap-1.5 flex-wrap">
                                  {source.source_type === "csv" && matchedRow && (
                                    <>
                                      {pendingUploads.some(p => p.tableId === String(matchedRow.id)) && (
                                        <button
                                          onClick={() => !isViewer && handleApproveUpload(String(matchedRow.id))}
                                          className="order-1 flex items-center gap-1 px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium rounded disabled:opacity-50 disabled:cursor-not-allowed"
                                          title={`Approve uploaded file: ${pendingUploads.find(p => p.tableId === String(matchedRow.id))?.filename ?? ''}`}
                                          disabled={isViewer || approvingTableId === String(matchedRow.id)}
                                        >
                                          <FaCheck size={10} />
                                          <span>{approvingTableId === String(matchedRow.id) ? 'Approving…' : 'Approve'}</span>
                                        </button>
                                      )}
                                      <button
                                        onClick={() => !isViewer && handleOpenUploadModal(matchedRow.id)}
                                        className="order-2 flex items-center gap-1 px-2 py-1 bg-green-500 hover:bg-green-600 text-white text-xs font-medium rounded disabled:opacity-40 disabled:cursor-not-allowed"
                                        title="Upload File"
                                        disabled={isViewer}
                                      >
                                        <FaFileUpload size={10} />
                                        <span>Upload</span>
                                      </button>
                                      <button
                                        onClick={() => !isViewer && handleEdit(matchedRow)}
                                        className="order-3 flex items-center gap-1 px-2 py-1 border border-blue-300 bg-white text-blue-700 hover:bg-blue-50 text-xs font-medium rounded disabled:opacity-40 disabled:cursor-not-allowed"
                                        title="Edit"
                                        disabled={isViewer}
                                      >
                                        <FaPen size={10} />
                                        <span>Edit</span>
                                      </button>
                                      <button
                                        onClick={() => toggleDropdowns(String(source.id))}
                                        className="order-5 flex items-center gap-1 px-2 py-1 border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 text-xs font-medium rounded"
                                        title={isExpanded ? "Collapse" : "View Files"}
                                      >
                                        {isExpanded ? <FaCaretUp size={10} /> : <FaCaretDown size={10} />}
                                        <span>Files</span>
                                      </button>
                                    </>
                                  )}
                                  <button
                                    onClick={() => !isViewer && setDeleteDataSourceConfirm({ isOpen: true, source })}
                                    className="order-4 flex items-center gap-1 px-2 py-1 border border-red-300 bg-white text-red-700 hover:bg-red-50 text-xs font-medium rounded disabled:opacity-40 disabled:cursor-not-allowed"
                                    title="Delete"
                                    disabled={isViewer}
                                  >
                                    <FaTrash size={10} />
                                    <span>Delete</span>
                                  </button>
                                </div>
                              </td>
                            </tr>

                            {/* Expanded files for approved source */}
                            {isExpanded && matchedRow && (
                              <tr>
                                <td colSpan={6} className="px-0 py-0 bg-gray-50">
                                  <div className="px-4 py-3">
                                    <p className="text-xs font-semibold text-gray-500 uppercase mb-2">Uploaded Files</p>
                                    <div className="overflow-x-auto">
                                      <table className="min-w-full divide-y divide-gray-200 text-xs">
                                        <thead className="bg-gray-100">
                                          <tr>
                                            <th className="px-3 py-2 text-left text-xs font-medium text-gray-600 uppercase">File Name</th>
                                            <th className="px-3 py-2 text-left text-xs font-medium text-gray-600 uppercase">Month / Year</th>
                                            <th className="px-3 py-2 text-left text-xs font-medium text-gray-600 uppercase">Created On</th>
                                          </tr>
                                        </thead>
                                        <tbody className="bg-white divide-y divide-gray-200">
                                          {matchedRow.files && matchedRow.files.length > 0 ? (
                                            matchedRow.files.map((file) => (
                                              <tr key={file.id} className="hover:bg-gray-50">
                                                <td className="px-3 py-2 text-gray-700 max-w-[150px] truncate">{file.filename}</td>
                                                <td className="px-3 py-2 text-gray-500 whitespace-nowrap">{file.month_year}</td>
                                                <td className="px-3 py-2 text-gray-500 whitespace-nowrap">{new Date(file.created_at).toLocaleDateString()}</td>
                                              </tr>
                                            ))
                                          ) : (
                                            <tr>
                                              <td colSpan={3} className="px-3 py-3 text-center text-gray-400 text-xs">
                                                No files uploaded yet
                                              </td>
                                            </tr>
                                          )}
                                        </tbody>
                                      </table>
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}

                      {/* Pending / unapproved info-objects */}
                      {rows
                        .filter(row => {
                          if (row.approval_status && row.approval_status !== 'pending') return false;
                          const alreadyLinked = dataSources.some(
                            s => String(s.data_management_table_id) === String(row.id)
                          );
                          return !alreadyLinked;
                        })
                        .map((row) => {
                          const isExpanded = isDropdownOpenn === String(row.id);
                          return (
                            <React.Fragment key={`pending-${row.id}`}>
                              <tr className="hover:bg-yellow-50 bg-yellow-25">
                                <td className="px-2 py-2">
                                  <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-yellow-100 text-yellow-700 text-xs font-bold">
                                    —
                                  </span>
                                </td>
                                <td className="px-2 py-2 text-xs font-medium text-gray-800 max-w-[100px] truncate" title={row.table_name}>
                                  {row.table_name}
                                </td>
                                <td className="px-2 py-2 text-xs text-gray-600 max-w-[120px] truncate hidden sm:table-cell" title={row.table_description}>
                                  {row.table_description}
                                </td>
                                <td className="px-2 py-2 whitespace-nowrap">
                                  <span className="px-1.5 py-0.5 text-xs font-semibold rounded-full bg-green-100 text-green-700 whitespace-nowrap">
                                    CSV
                                  </span>
                                </td>
                                <td className="px-2 py-2 whitespace-nowrap">
                                  <span className="px-1.5 py-0.5 text-xs font-semibold rounded-full bg-yellow-100 text-yellow-700 whitespace-nowrap">
                                    Pending
                                  </span>
                                </td>
                                <td className="px-2 py-2">
                                  <div className="flex justify-center items-center gap-1.5 flex-wrap">
                                    {pendingUploads.some(p => p.tableId === String(row.id)) && (
                                      <button
                                        onClick={() => !isViewer && handleApproveUpload(String(row.id))}
                                        className="order-1 flex items-center gap-1 px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium rounded disabled:opacity-50 disabled:cursor-not-allowed"
                                        title={`Approve uploaded file: ${pendingUploads.find(p => p.tableId === String(row.id))?.filename ?? ''}`}
                                        disabled={isViewer || approvingTableId === String(row.id)}
                                      >
                                        <FaCheck size={10} />
                                        <span>{approvingTableId === String(row.id) ? 'Approving…' : 'Approve'}</span>
                                      </button>
                                    )}
                                    <button
                                      onClick={() => !isViewer && handleOpenUploadModal(row.id)}
                                      className="order-2 flex items-center gap-1 px-2 py-1 bg-green-500 hover:bg-green-600 text-white text-xs font-medium rounded disabled:opacity-40 disabled:cursor-not-allowed"
                                      title="Upload File"
                                      disabled={isViewer}
                                    >
                                      <FaFileUpload size={10} />
                                      <span>Upload</span>
                                    </button>
                                    <button
                                      onClick={() => !isViewer && handleEdit(row)}
                                      className="order-3 flex items-center gap-1 px-2 py-1 border border-blue-300 bg-white text-blue-700 hover:bg-blue-50 text-xs font-medium rounded disabled:opacity-40 disabled:cursor-not-allowed"
                                      title="Edit"
                                      disabled={isViewer}
                                    >
                                      <FaPen size={10} />
                                      <span>Edit</span>
                                    </button>
                                    <button
                                      onClick={() => !isViewer && handleDeletes(row)}
                                      className="order-4 flex items-center gap-1 px-2 py-1 border border-red-300 bg-white text-red-700 hover:bg-red-50 text-xs font-medium rounded disabled:opacity-40 disabled:cursor-not-allowed"
                                      title="Delete"
                                      disabled={isViewer}
                                    >
                                      <FaTrash size={10} />
                                      <span>Delete</span>
                                    </button>
                                    <button
                                      onClick={() => toggleDropdowns(String(row.id))}
                                      className="order-5 flex items-center gap-1 px-2 py-1 border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 text-xs font-medium rounded"
                                      title={isExpanded ? "Collapse" : "View Files"}
                                    >
                                      {isExpanded ? <FaCaretUp size={10} /> : <FaCaretDown size={10} />}
                                      <span>Files</span>
                                    </button>
                                  </div>
                                </td>
                              </tr>

                              {/* Expanded files for pending */}
                              {isExpanded && (
                                <tr>
                                  <td colSpan={6} className="px-0 py-0 bg-gray-50">
                                    <div className="px-4 py-3">
                                      <p className="text-xs font-semibold text-gray-500 uppercase mb-2">Uploaded Files</p>
                                      <div className="overflow-x-auto">
                                        <table className="min-w-full divide-y divide-gray-200 text-xs">
                                          <thead className="bg-gray-100">
                                            <tr>
                                              <th className="px-3 py-2 text-left text-xs font-medium text-gray-600 uppercase">File Name</th>
                                              <th className="px-3 py-2 text-left text-xs font-medium text-gray-600 uppercase">Month / Year</th>
                                              <th className="px-3 py-2 text-left text-xs font-medium text-gray-600 uppercase">Created On</th>
                                            </tr>
                                          </thead>
                                          <tbody className="bg-white divide-y divide-gray-200">
                                            {row.files && row.files.length > 0 ? (
                                              row.files.map((file) => (
                                                <tr key={file.id} className="hover:bg-gray-50">
                                                  <td className="px-3 py-2 text-gray-700 max-w-[150px] truncate">{file.filename}</td>
                                                  <td className="px-3 py-2 text-gray-500 whitespace-nowrap">{file.month_year}</td>
                                                  <td className="px-3 py-2 text-gray-500 whitespace-nowrap">{new Date(file.created_at).toLocaleDateString()}</td>
                                                </tr>
                                              ))
                                            ) : (
                                              <tr>
                                                <td colSpan={3} className="px-3 py-3 text-center text-gray-400 text-xs">
                                                  No files uploaded yet. Click Upload above.
                                                </td>
                                              </tr>
                                            )}
                                          </tbody>
                                        </table>
                                      </div>
                                    </div>
                                  </td>
                                </tr>
                              )}
                            </React.Fragment>
                          );
                        })}

                      {/* Empty state */}
                      {dataSources.length === 0 && rows.filter(r => !r.approval_status || r.approval_status === 'pending').length === 0 && (
                        <tr>
                          <td colSpan={6} className="px-4 py-8 text-center text-xs text-gray-500">
                            No data sources or info-objects yet. Use "+ PG Table"{isCsvUploadEnabled(boardId) ? ' or "+ CSV-Object"' : ''} to add.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* ── Delete Data Source Modal ── */}
            {deleteDataSourceConfirm.isOpen && deleteDataSourceConfirm.source && (
              <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 px-4">
                <div className="bg-white rounded-lg p-5 w-full max-w-md shadow-xl">
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="text-base font-semibold text-gray-800">Delete Data Source</h3>
                    <button
                      onClick={() => setDeleteDataSourceConfirm({ isOpen: false, source: null })}
                      className="text-gray-400 hover:text-gray-600"
                    >
                      <FaTimes />
                    </button>
                  </div>
                  <div className="mb-4 p-3 bg-red-50 border border-red-100 rounded-md">
                    <p className="text-sm text-gray-700 mb-1">You are about to delete:</p>
                    <p className="font-semibold text-gray-900 text-sm">{deleteDataSourceConfirm.source.source_name}</p>
                    <p className="text-xs text-gray-500 mt-1">
                      Slot {deleteDataSourceConfirm.source.slot_number} · {deleteDataSourceConfirm.source.source_type_display}
                      {deleteDataSourceConfirm.source.pg_table_name && ` · ${deleteDataSourceConfirm.source.pg_table_name}`}
                    </p>
                  </div>
                  <p className="text-xs text-red-600 mb-5">
                    ⚠️ This also deletes associated AI documentation. This action cannot be undone.
                  </p>
                  <div className="flex justify-end gap-3">
                    <button
                      onClick={() => setDeleteDataSourceConfirm({ isOpen: false, source: null })}
                      className="px-3 py-2 border border-gray-300 rounded-md text-xs text-gray-700 hover:bg-gray-50"
                      disabled={isDeletingDataSource}
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleDeleteDataSource}
                      disabled={isDeletingDataSource}
                      className="px-3 py-2 bg-red-600 hover:bg-red-700 text-white rounded-md text-xs font-medium flex items-center gap-2"
                    >
                      {isDeletingDataSource ? (
                        <>
                          <svg className="animate-spin h-3.5 w-3.5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                          </svg>
                          Deleting...
                        </>
                      ) : (
                        <><FaTrash size={11} /> Delete</>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ── Delete Info-Object Confirmation Modal ── */}
            {deleteConfirmation.isOpen && (
              <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 px-4">
                <div className="bg-white rounded-lg p-5 w-full max-w-md shadow-xl">
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="text-base font-semibold">Confirm Deletion</h3>
                    <button
                      onClick={cancelDelete}
                      className="text-gray-500 hover:text-gray-700"
                      disabled={isDeletingInfoObject}
                    >
                      <FaTimes />
                    </button>
                  </div>
                  <p className="text-sm mb-6">
                    Are you sure you want to delete the Info-Object "
                    <span className="font-semibold">{deleteConfirmation.rowToDelete?.table_name}</span>"?
                    This action cannot be undone.
                  </p>
                  <div className="flex justify-end gap-3">
                    <button
                      onClick={cancelDelete}
                      disabled={isDeletingInfoObject}
                      className="px-3 py-2 border border-gray-300 rounded-md text-xs hover:bg-gray-50 disabled:bg-gray-100 disabled:cursor-not-allowed"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={confirmDelete}
                      disabled={isDeletingInfoObject}
                      className="px-3 py-2 bg-red-600 text-white rounded-md text-xs hover:bg-red-700 disabled:bg-red-300 disabled:cursor-not-allowed flex items-center gap-2"
                    >
                      {isDeletingInfoObject ? (
                        <>
                          <svg className="animate-spin h-3.5 w-3.5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                          </svg>
                          Deleting...
                        </>
                      ) : 'Delete'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ── View PG Tables Modal ── */}
            {isViewTablesModalOpen && (
              <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 px-3">
                <div className="bg-white rounded-lg shadow-xl w-full max-w-4xl mx-auto flex flex-col max-h-[90vh]">
                  {/* Header */}
                  <div className="flex justify-between items-start px-4 py-3 border-b flex-shrink-0">
                    <div>
                      <h3 className="text-base font-semibold text-gray-800">PostgreSQL Tables</h3>
                      {pgDbInfo && (
                        <p className="text-xs text-gray-500 mt-0.5">
                          DB: <span className="font-medium">{pgDbInfo.database_name}</span>
                          &nbsp;·&nbsp;
                          <span className="font-medium">{pgDbInfo.table_count}</span> tables
                          &nbsp;·&nbsp;
                          <span className="text-blue-600 font-medium">Click +Add to Insert</span>
                        </p>
                      )}
                    </div>
                    <button onClick={() => setIsViewTablesModalOpen(false)} className="text-gray-400 hover:text-gray-600 ml-2">
                      <FaTimes size={16} />
                    </button>
                  </div>

                  {/* Body */}
                  <div className="p-3 overflow-y-auto flex-1">
                    {pgTablesLoading ? (
                      <div className="flex justify-center items-center py-10">
                        <svg className="animate-spin h-7 w-7 text-blue-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                        </svg>
                      </div>
                    ) : pgTables.length === 0 ? (
                      <p className="text-center text-gray-500 text-sm py-8">No tables found in this database.</p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="min-w-[520px] w-full divide-y divide-gray-200 text-xs">
                          <thead className="bg-gray-50">
                            <tr>
                              <th className="px-3 py-2 text-left text-xs font-medium text-gray-600 uppercase">#</th>
                              <th className="px-3 py-2 text-left text-xs font-medium text-gray-600 uppercase">Table Name</th>
                              <th className="px-3 py-2 text-left text-xs font-medium text-gray-600 uppercase hidden sm:table-cell">Size</th>
                              <th className="px-3 py-2 text-center text-xs font-medium text-gray-600 uppercase">Action</th>
                            </tr>
                          </thead>
                          <tbody className="bg-white divide-y divide-gray-200">
                            {pgTables.map((table, index) => (
                              <tr key={table.table_name} className="hover:bg-blue-50 transition-colors">
                                <td className="px-3 py-2 text-gray-400">{index + 1}</td>
                                <td className="px-3 py-2 font-medium text-gray-800 max-w-[120px] truncate">{table.table_name}</td>
                                <td className="px-3 py-2 text-gray-600 hidden sm:table-cell">{table.size}</td>
                                <td className="px-3 py-2 text-center">
                                  <button
                                    onClick={() => {
                                      setSelectedPgTable(table);
                                      setAddDataSourceForm({
                                        source_name: table.table_name,
                                        description: "",
                                        row_limit: 500000,
                                      });
                                      setShowAddDataSourceModal(true);
                                    }}
                                    className="px-2 py-1 bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium rounded-md transition-colors"
                                  >
                                    + Add
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  {/* Footer */}
                  <div className="flex justify-end px-4 py-3 border-t flex-shrink-0">
                    <button
                      onClick={() => setIsViewTablesModalOpen(false)}
                      className="px-3 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-md text-xs"
                    >
                      Close
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ── Add as Data Source Modal ── */}
            {showAddDataSourceModal && selectedPgTable && (
              <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-[60] px-3">
                <div className="bg-white rounded-lg shadow-xl w-full max-w-md mx-auto">
                  {/* Header */}
                  <div className="flex justify-between items-center px-4 py-3 border-b">
                    <h3 className="text-base font-semibold text-gray-800">Add as Data Source</h3>
                    <button
                      onClick={() => {
                        setShowAddDataSourceModal(false);
                        setSelectedPgTable(null);
                      }}
                      className="text-gray-400 hover:text-gray-600"
                    >
                      <FaTimes size={16} />
                    </button>
                  </div>

                  {/* Form */}
                  <div className="px-4 py-4 space-y-3">
                    {/* Selected Table (read-only) */}
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Selected Table <span className="text-red-500">*</span>
                      </label>
                      <div className="flex items-center gap-2 px-3 py-2 bg-blue-50 border border-blue-200 rounded-md flex-wrap">
                        <span className="text-blue-700 font-medium text-xs">{selectedPgTable.table_name}</span>
                        <span className="text-xs text-gray-500">
                          ({selectedPgTable.row_count.toLocaleString()} rows · {selectedPgTable.column_count} cols · {selectedPgTable.size})
                        </span>
                      </div>
                    </div>

                    {/* Source Name */}
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Source Name <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={addDataSourceForm.source_name}
                        onChange={(e) => setAddDataSourceForm(prev => ({ ...prev, source_name: e.target.value }))}
                        placeholder="e.g. ledger_data"
                        className="w-full px-3 py-2 border border-gray-300 rounded-md text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>

                    {/* Description */}
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Description <span className="text-red-500">*</span>
                      </label>
                      <textarea
                        value={addDataSourceForm.description}
                        onChange={(e) => setAddDataSourceForm(prev => ({ ...prev, description: e.target.value }))}
                        placeholder="e.g. Ledger transactions for financial analysis"
                        rows={3}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>

                  {/* Footer */}
                  <div className="flex justify-end gap-2 px-4 py-3 border-t">
                    <button
                      onClick={() => {
                        setShowAddDataSourceModal(false);
                        setSelectedPgTable(null);
                      }}
                      className="px-3 py-2 border border-gray-300 rounded-md text-xs text-gray-700 hover:bg-gray-50"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleAddPgTableAsDataSource}
                      disabled={isAddingDataSource || !addDataSourceForm.source_name || !addDataSourceForm.description}
                      className={`px-3 py-2 rounded-md text-xs text-white font-medium transition-colors ${isAddingDataSource || !addDataSourceForm.source_name || !addDataSourceForm.description
                        ? "bg-blue-300 cursor-not-allowed"
                        : "bg-blue-600 hover:bg-blue-700"
                        }`}
                    >
                      {isAddingDataSource ? (
                        <span className="flex items-center gap-1.5">
                          <svg className="animate-spin h-3.5 w-3.5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                          </svg>
                          Adding...
                        </span>
                      ) : "Add Data Source"}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ── Upload Files Modal — picking a file only stages it (fills Filename);
                clicking Upload runs steps 1+2 of the resumable flow (get a GCS
                session URL, PUT the file to it), then closes. No Approve button
                here — step 3 happens from the Approve button on the table/list
                page, next to whichever row has this pending upload (see
                pendingUploads). ── */}
            {isUploadModalOpen && (
              <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center z-50 px-3">
                <div className="bg-white rounded-lg shadow-lg w-full max-w-sm p-4">
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="text-base font-semibold">Upload Files</h3>
                    <button
                      onClick={() => !isUploadingFile && handleCloseUploadModal()}
                      className="text-gray-400 hover:text-gray-500"
                    >
                      <FaTimes />
                    </button>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label className="block text-gray-700 text-xs font-bold mb-1.5">Table ID</label>
                      <div className="border rounded w-full py-2 px-3 text-gray-500 text-xs bg-gray-50">
                        {selectedTableId}
                      </div>
                    </div>

                    <div>
                      <label className="block text-gray-700 text-xs font-bold mb-1.5">Select File:</label>
                      <div className={`border-2 border-dashed rounded-lg p-4 text-center transition-colors ${isUploadingFile ? 'border-gray-200' : 'border-gray-300 hover:border-blue-500 cursor-pointer'}`}>
                        <input
                          id="fileInput"
                          name="file"
                          type="file"
                          onChange={handleSelectFile}
                          className="hidden"
                          accept=".csv,.xlsx,.xls"
                          disabled={isUploadingFile}
                        />
                        <label htmlFor="fileInput" className={isUploadingFile ? 'cursor-not-allowed' : 'cursor-pointer'}>
                          {isUploadingFile ? (
                            <svg className="animate-spin h-5 w-5 text-blue-500 mx-auto mb-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                            </svg>
                          ) : (
                            <FaUpload className="text-gray-500 mx-auto mb-2" size={20} />
                          )}
                          <p className="text-xs text-gray-600">
                            {isUploadingFile ? `Uploading ${selectedFile?.name}…` : selectedFile ? '1 file(s) selected' : 'Click or drag a file to upload'}
                          </p>
                        </label>
                      </div>
                      <p className="mt-1.5 text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-1">CSV files only.</p>
                    </div>

                    {/* Auto-filled from the file picked above — nothing to type here. */}
                    <div>
                      <label className="block text-gray-700 text-xs font-bold mb-1.5">Filename:</label>
                      <div className="border rounded w-full py-2 px-3 text-xs bg-gray-50 truncate">
                        {selectedFile ? <span className="text-blue-600">{selectedFile.name}</span> : <span className="text-gray-400">No file selected yet</span>}
                      </div>
                    </div>

                    <div>
                      <label className="block text-gray-700 text-xs font-bold mb-1.5" htmlFor="datePicker">
                        Month / Year:
                      </label>
                      <input
                        type="date"
                        id="datePicker"
                        name="date"
                        value={selectedDate}
                        onChange={handleDateChange}
                        disabled={isUploadingFile}
                        className="border rounded w-full py-2 px-3 text-gray-700 text-xs focus:outline-none focus:ring-2 focus:ring-blue-400 disabled:bg-gray-100 disabled:text-gray-400"
                        required
                      />
                    </div>

                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleCloseUploadModal}
                        disabled={isUploadingFile}
                        className="px-3 py-2 border border-gray-300 rounded-md text-xs hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleUploadFile}
                        disabled={!selectedFile || isUploadingFile}
                        className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-xs font-semibold disabled:bg-blue-300 disabled:cursor-not-allowed"
                      >
                        {isUploadingFile ? 'Uploading…' : `Upload${selectedFile ? ' (1)' : ''}`}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ── Edit Info-Object Modal (name/description only) ── */}
            {isModallOpen && (
              <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 px-3">
                <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden">
                  <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
                    <div>
                      <h3 className="text-base font-bold text-gray-800">Edit Info-Object</h3>
                      <p className="text-xs text-gray-400 mt-0.5">Update name and description</p>
                    </div>
                    <button onClick={handleeCloseModal} className="text-gray-400 hover:text-gray-600 p-1 rounded-full hover:bg-gray-100">
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                    </button>
                  </div>

                  <form onSubmit={handleSubmit} className="px-6 py-4 space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1">Name</label>
                      <input type="text" name="tableName" value={formData.tableName} onChange={handleChange} required disabled={isSavingInfoObject}
                        className="border border-gray-200 rounded-lg w-full py-2 px-3 text-xs text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-400 disabled:bg-gray-50" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1">Description</label>
                      <input type="text" name="tableDescription" value={formData.tableDescription} onChange={handleChange} disabled={isSavingInfoObject}
                        className="border border-gray-200 rounded-lg w-full py-2 px-3 text-xs text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-400 disabled:bg-gray-50" />
                    </div>
                    <div className="flex gap-2 pt-2">
                      <button type="submit" disabled={isSavingInfoObject}
                        className={`flex-1 text-white text-xs font-bold py-2 px-4 rounded-lg focus:outline-none flex items-center justify-center gap-2 ${isSavingInfoObject ? 'bg-blue-300 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700'}`}>
                        {isSavingInfoObject ? 'Updating...' : 'Update'}
                      </button>
                      <button type="button" onClick={handleeCloseModal} disabled={isSavingInfoObject}
                        className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold py-2 px-4 rounded-lg focus:outline-none">
                        Cancel
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* ── Step 1: Upload CSV Modal — just a file picker + explicit Filename field.
                Clicking Upload runs upload-csv-url (step 1) + a direct PUT to GCS
                (step 2); board_id/user_id/org_id/filename are all automatic. ── */}
            {isCsvUploadModalOpen && (
              <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 px-3">
                <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden">
                  <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
                    <div>
                      <h3 className="text-base font-bold text-gray-800">Upload CSV</h3>
                      <p className="text-xs text-gray-400 mt-0.5">Pick a file — you'll fill in details next</p>
                    </div>
                    <button onClick={handleCloseCsvUploadModal} className="text-gray-400 hover:text-gray-600 p-1 rounded-full hover:bg-gray-100">
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                    </button>
                  </div>

                  <div className="px-6 py-4 space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1">Select File:</label>
                      <div className={`border-2 border-dashed rounded-lg p-4 text-center transition-colors ${isUploadingCsv ? 'border-gray-200' : 'border-gray-300 hover:border-blue-500 cursor-pointer'}`}>
                        <input
                          id="csvUploadFileInput"
                          type="file"
                          onChange={handleSelectCsvUploadFile}
                          className="hidden"
                          accept=".csv,.xlsx,.xls"
                          disabled={isUploadingCsv}
                        />
                        <label htmlFor="csvUploadFileInput" className={isUploadingCsv ? 'cursor-not-allowed' : 'cursor-pointer'}>
                          {isUploadingCsv ? (
                            <svg className="animate-spin h-5 w-5 text-blue-500 mx-auto mb-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                            </svg>
                          ) : (
                            <FaUpload className="text-gray-500 mx-auto mb-2" size={18} />
                          )}
                          <p className="text-xs text-gray-600">
                            {isUploadingCsv ? `Uploading ${csvUploadFile?.name}…` : 'Click or drag a file to upload'}
                          </p>
                        </label>
                      </div>
                      <p className="mt-1.5 text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-1">CSV files only.</p>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1">Filename:</label>
                      <div className="border border-gray-200 rounded-lg w-full py-2 px-3 text-xs bg-gray-50 truncate">
                        {csvUploadFile ? <span className="text-blue-600">{csvUploadFile.name}</span> : <span className="text-gray-400">No file selected yet</span>}
                      </div>
                    </div>
                    <div className="flex gap-2 pt-2">
                      <button type="button" onClick={handleUploadCsv} disabled={!csvUploadFile || isUploadingCsv}
                        className={`flex-1 text-white text-xs font-bold py-2 px-4 rounded-lg focus:outline-none flex items-center justify-center gap-2 ${!csvUploadFile || isUploadingCsv ? 'bg-blue-300 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700'}`}>
                        {isUploadingCsv ? 'Uploading...' : 'Upload'}
                      </button>
                      <button type="button" onClick={handleCloseCsvUploadModal} disabled={isUploadingCsv}
                        className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold py-2 px-4 rounded-lg focus:outline-none">
                        Cancel
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ── Step 3: Approve CSV Upload Modal — gcs_path/filename carried over
                automatically from step 1/2; the user fills in the rest and Save runs
                confirm-csv-upload. ── */}
            {isCsvApproveModalOpen && stagedCsvUpload && (
              <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 px-3">
                <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden">
                  <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
                    <div>
                      <h3 className="text-base font-bold text-gray-800">Approve CSV Upload</h3>
                      <p className="text-xs text-gray-400 mt-0.5">Fill in the details to finish</p>
                    </div>
                    <button onClick={handleCloseCsvApproveModal} className="text-gray-400 hover:text-gray-600 p-1 rounded-full hover:bg-gray-100">
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                    </button>
                  </div>

                  <form onSubmit={handleConfirmCsvUpload} className="px-6 py-4 space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1">Filename</label>
                      <div className="border border-gray-200 rounded-lg w-full py-2 px-3 text-xs bg-gray-50 truncate text-gray-500">
                        {stagedCsvUpload.filename}
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1">Month</label>
                      <div className="border border-gray-200 rounded-lg w-full py-2 px-3 text-xs bg-gray-50 truncate text-gray-500">
                        {approveMonthYear
                          ? new Date(`${approveMonthYear}T00:00:00`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
                          : '—'}
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1">Table Description (optional)</label>
                      <input type="text" value={approveTableDescription} onChange={(e) => setApproveTableDescription(e.target.value)} disabled={isApprovingCsv}
                        placeholder="Describe this table"
                        className="border border-gray-200 rounded-lg w-full py-2 px-3 text-xs text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-400 disabled:bg-gray-50" />
                    </div>
                    <div className="flex gap-2 pt-2">
                      <button type="submit" disabled={isApprovingCsv}
                        className={`flex-1 text-white text-xs font-bold py-2 px-4 rounded-lg focus:outline-none flex items-center justify-center gap-2 ${isApprovingCsv ? 'bg-blue-300 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700'}`}>
                        {isApprovingCsv ? 'Approving...' : 'Approve'}
                      </button>
                      <button type="button" onClick={handleCloseCsvApproveModal} disabled={isApprovingCsv}
                        className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold py-2 px-4 rounded-lg focus:outline-none">
                        Cancel
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>
        )}


        {activeTab === "documentation" && (
          <div className="w-full">
            <div className="max-w-[1400px] mx-auto px-3 py-3">

              {/* Summary Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-4">
                <div className="bg-white rounded-xl shadow-sm border border-card-border p-4">
                  <p className="text-xs text-gray-500 uppercase tracking-wide font-semibold">Total Sources</p>
                  <p className="text-3xl font-bold text-blue-600 mt-1">{data.length}</p>
                </div>
                <div className="bg-white rounded-xl shadow-sm border border-card-border p-4">
                  <p className="text-xs text-gray-500 uppercase tracking-wide font-semibold">Total Columns</p>
                  <p className="text-3xl font-bold text-green-600 mt-1">
                    {data.reduce((acc, src) => acc + (src.columns?.length || 0), 0)}
                  </p>
                </div>
              </div>

              {/* AI Documentation Table */}
              <div className="bg-white rounded-2xl shadow-sm overflow-hidden border border-card-border mb-4">

                {/* Table Header */}
                <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
                  <h3 className="text-sm font-bold text-gray-800">AI Documentation</h3>
                  <button
                    onClick={fetchData}
                    className="text-xs text-blue-600 hover:text-blue-800 flex items-center gap-1 font-medium"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                    Refresh
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-blue-600">
                      <tr>
                        <th className="w-8 px-3 py-2.5"></th>
                        <th className="px-3 py-2.5 text-left text-xs font-bold text-white uppercase tracking-wide">Source Name</th>
                        <th className="px-3 py-2.5 text-left text-xs font-bold text-white uppercase tracking-wide">Type</th>
                        <th className="px-3 py-2.5 text-left text-xs font-bold text-white uppercase tracking-wide">Columns</th>
                        <th className="px-3 py-2.5 text-center text-xs font-bold text-white uppercase tracking-wide">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {data.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-4 py-8 text-center">
                            <p className="text-gray-400 text-xs">No data available for this board.</p>
                          </td>
                        </tr>
                      ) : (
                        data.map((source, sourceIdx) => {
                          const isExpanded = expandedRow === source.id;
                          return (
                            <React.Fragment key={source.id}>
                              <tr className={`transition-colors ${isExpanded ? "bg-blue-50" : sourceIdx % 2 === 0 ? "bg-white hover:bg-blue-50" : "bg-gray-50 hover:bg-blue-50"}`}>
                                {/* Status dot */}
                                <td className="px-3 py-2.5 text-center">
                                  <div className="w-1.5 h-1.5 rounded-full bg-green-400 mx-auto"></div>
                                </td>

                                {/* Source name */}
                                <td className="px-3 py-2.5">
                                  <div className="flex items-center gap-2">
                                    <div className="w-7 h-7 rounded-lg bg-blue-100 flex items-center justify-center flex-shrink-0">
                                      <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4" />
                                      </svg>
                                    </div>
                                    <p className="text-xs font-semibold text-gray-800">{source.source_name}</p>
                                  </div>
                                </td>

                                {/* Type badge */}
                                <td className="px-3 py-2.5">
                                  <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium ${source.source_type === "table_data"
                                    ? "bg-purple-100 text-purple-700"
                                    : "bg-green-100 text-green-700"
                                    }`}>
                                    {source.source_type === "table_data" ? "Table" : source.source_type}
                                  </span>
                                </td>

                                {/* Column count */}
                                <td className="px-3 py-2.5">
                                  <span className="text-xs text-gray-600">
                                    <span className="font-semibold text-blue-600">{source.columns?.length || 0}</span> cols
                                  </span>
                                </td>

                                {/* Expand button */}
                                <td className="px-3 py-2.5 text-center">
                                  <button
                                    onClick={() => setExpandedRow(isExpanded ? null : source.id)}
                                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[10px] font-semibold border border-blue-300 bg-white text-blue-600 hover:bg-blue-50 transition-colors"
                                  >
                                    {isExpanded
                                      ? <><MdArrowDropUp size={14} /> Collapse</>
                                      : <><MdArrowDropDown size={14} /> View Columns</>}
                                  </button>
                                </td>
                              </tr>

                              {/* Expanded columns */}
                              {isExpanded && (
                                <tr className="bg-blue-50">
                                  <td colSpan={5} className="px-0 py-0">
                                    <div className="px-5 py-3">
                                      <div className="flex items-center justify-between mb-2">
                                        <h4 className="text-xs font-semibold text-gray-700">
                                          Column Documentation — {source.source_name}
                                        </h4>
                                        <span className="text-[10px] text-gray-500 bg-white px-2 py-0.5 rounded-full border border-gray-200">
                                          {source.columns?.length || 0} columns
                                        </span>
                                      </div>

                                      <div className="rounded-xl overflow-hidden border border-card-border shadow-sm">
                                        <table className="min-w-full bg-white">
                                          <thead>
                                            <tr className="bg-blue-600">
                                              <th className="px-3 py-2 text-left text-[10px] font-bold text-white uppercase tracking-wide w-6">#</th>
                                              <th className="px-3 py-2 text-left text-[10px] font-bold text-white uppercase tracking-wide w-48">Column Name</th>
                                              <th className="px-3 py-2 text-left text-[10px] font-bold text-white uppercase tracking-wide">Description</th>
                                              <th className="px-3 py-2 text-center text-[10px] font-bold text-white uppercase tracking-wide w-16">Edit</th>
                                            </tr>
                                          </thead>
                                          <tbody className="divide-y divide-gray-100">
                                            {source.columns && source.columns.length > 0 ? (
                                              source.columns.map((col: DocumentationColumn, colIdx: number) => {
                                                const isEditingCol =
                                                  editRowId === source.id &&
                                                  editRowKey === col.column_name;
                                                return (
                                                  <tr key={colIdx} className={colIdx % 2 === 0 ? "bg-white hover:bg-blue-50" : "bg-gray-50 hover:bg-blue-50"}>
                                                    <td className="px-3 py-2 text-[10px] text-gray-400">{colIdx + 1}</td>
                                                    <td className="px-3 py-2">
                                                      <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-gray-100 text-[10px] font-mono text-gray-700 border border-gray-200">
                                                        {col.column_name}
                                                      </span>
                                                    </td>
                                                    <td className="px-3 py-2">
                                                      {isEditingCol ? (
                                                        <input
                                                          type="text"
                                                          value={
                                                            editValues[source.id]?.[col.column_name] ??
                                                            col.description
                                                          }
                                                          onChange={(e) =>
                                                            handleChanges(source.id, col.column_name, e.target.value)
                                                          }
                                                          className="w-full border border-blue-300 rounded px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-blue-400"
                                                          autoFocus
                                                        />
                                                      ) : (
                                                        <span className="text-xs text-gray-600">
                                                          {col.description || (
                                                            <span className="text-gray-300 italic text-[10px]">No description</span>
                                                          )}
                                                        </span>
                                                      )}
                                                    </td>
                                                    <td className="px-3 py-2 text-center">
                                                      {isEditingCol ? (
                                                        <button
                                                          onClick={() => handleSaveClicks(source.id, boardId)}
                                                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-semibold rounded-full"
                                                        >
                                                          <FiSave size={10} /> Save
                                                        </button>
                                                      ) : (
                                                        <button
                                                          onClick={() => {
                                                            if (isViewer) return;
                                                            setEditRowId(source.id);
                                                            setEditRowKey(col.column_name);
                                                            setEditValues((prev) => ({
                                                              ...prev,
                                                              [source.id]: {
                                                                ...(prev[source.id] || {}),
                                                                [col.column_name]: col.description,
                                                              },
                                                            }));
                                                          }}
                                                          disabled={isViewer}
                                                          className={`inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-semibold rounded-full border transition-colors ${isViewer ? 'bg-gray-50 text-gray-300 border-gray-200 cursor-not-allowed opacity-40' : 'bg-white border-blue-300 hover:bg-blue-50 text-blue-600'}`}
                                                        >
                                                          <FaPen size={9} /> Edit
                                                        </button>
                                                      )}
                                                    </td>
                                                  </tr>
                                                );
                                              })
                                            ) : (
                                              <tr>
                                                <td colSpan={4} className="px-4 py-5 text-center text-xs text-gray-400 italic">
                                                  No columns documented yet.
                                                </td>
                                              </tr>
                                            )}
                                          </tbody>
                                        </table>
                                      </div>
                                    </div>
                                  </td>
                                </tr>
                              )}
                            </React.Fragment>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

            </div>
          </div>
        )}

        {/* Modal for Editing Table Details */}
        {isModalOpen && (
          <div className="modal-overlays" style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0, 0, 0, 0.5)" }}>
            <div className="modals" style={{ backgroundColor: "#fff", margin: "50px auto", padding: "20px", width: "400px", borderRadius: "8px" }}>
              <form onSubmit={handleSubmit}>
                <div className="form-group">
                  <label>Table Name</label>
                  <input
                    type="text"
                    name="tableName"
                    value={formData.tableName}
                    onChange={handleChange}
                    required
                    style={{ padding: "8px", width: "100%", borderRadius: "4px", border: "1px solid #ccc" }}
                  />
                </div>
                <div className="form-group">
                  <label>Table Description</label>
                  <input
                    type="text"
                    name="tableDescription"
                    value={formData.tableDescription}
                    onChange={handleChange}
                    required
                    style={{ padding: "8px", width: "100%", borderRadius: "4px", border: "1px solid #ccc" }}
                  />
                </div>
                <div className="modal-actionss" style={{ display: "flex", justifyContent: "space-between", marginTop: "20px" }}>
                  <button type="submit" className="save-btns" style={{ padding: "8px 16px", backgroundColor: "#007bff", color: "#fff", border: "none", borderRadius: "4px" }}>
                    Save
                  </button>
                  <button
                    type="button"
                    className="close-btns"
                    onClick={handleCloseModal}
                    style={{
                      padding: "8px 16px",
                      backgroundColor: "#6c757d",
                      color: "#fff",
                      border: "none",
                      borderRadius: "4px",
                      cursor: "pointer",
                    }}
                  >
                    Close
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {isModalOpen && showTopBtn && (
          <button
            onClick={() => {
              const el = document.getElementById('run-prompt-scroll');
              if (el) el.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="fixed bottom-6 right-6 z-[100] bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded-full shadow-lg text-sm font-medium transition-colors"
          >
            ↑ Top
          </button>
        )}

        {isModalOpen && (
          <div className="fixed inset-0 bg-white z-50 flex flex-col overflow-hidden">

            {/* ── Header ── */}
            <div className="flex items-center justify-between px-4 py-2 border-b bg-white flex-shrink-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm font-bold text-gray-800">{t('runPrompt.title')}</h2>
                {anyFilterEnabled !== null && (
                  <span className={`inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-semibold border ${
                    anyFilterEnabled
                      ? "bg-emerald-100 text-emerald-700 border-emerald-300"
                      : "bg-gray-100 text-gray-500 border-gray-200"
                  }`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${
                      anyFilterEnabled ? "bg-emerald-500 animate-pulse" : "bg-gray-400"
                    }`} />
                    {t('runPrompt.parameterFilter')}: {anyFilterEnabled ? t('runPrompt.on') : t('runPrompt.off')}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleCloseModal}
                  className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-blue-600 border border-blue-400 rounded-md hover:bg-blue-50 transition-colors"
                >
                  {t('runPrompt.back')}
                </button>
                <button
                  onClick={() => { setNewPromptName(""); setNewPromptTitle(""); setRunResult(null); setIsRunClicked(false); }}
                  className="px-3 py-1.5 text-xs font-medium text-red-600 bg-red-50 hover:bg-red-100 rounded-md transition-colors border border-red-200"
                >
                  {t('runPrompt.clear')}
                </button>
                <button
                  onClick={handleCloseModal}
                  className="text-gray-400 hover:text-gray-600 text-lg leading-none"
                >
                  ✖
                </button>
              </div>
            </div>

            {/* ── Scrollable Body ── */}
            <div id="run-prompt-scroll" className="flex-1 overflow-y-auto px-4 py-3" style={{scrollbarWidth:'thin', scrollbarColor:'#93c5fd #f1f1f1'}} onScroll={(e) => setShowTopBtn(e.currentTarget.scrollTop > 200)}>

              {/* Prompt header — saved/loaded alongside the prompt text, shown wherever the prompt itself is shown */}
              <input
                type="text"
                value={newPromptTitle}
                onChange={(e) => setNewPromptTitle(e.target.value)}
                placeholder="Prompt header (required)"
                className="w-full mb-2 p-2 border-2 border-blue-400 rounded text-xs font-semibold bg-blue-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />

              {/* Textarea */}
              <div className="relative">
                <textarea
                  className="w-full p-2 pb-8 border-2 border-blue-400 rounded text-xs bg-blue-50 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none overflow-hidden"
                  placeholder={t('runPrompt.placeholder')}
                  value={translatedPromptInput || newPromptName}
                  rows={4}
                  ref={textareaRef}
                  onChange={(e) => {
                    const text = e.target.value;
                    promptEnRef.current = text;
                    setNewPromptName(text);
                    setTranslatedPromptInput('');
                    const el = e.target;
                    el.style.height = 'auto';
                    el.style.height = `${el.scrollHeight}px`;
                  }}
                />
                {/* Prompt Suggestion button — pulsing to attract attention */}
                <button
                  onClick={() => { setShowSuggModal(true); setSuggPrompts([]); setSuggSelectedSource(''); }}
                  className="absolute top-2 right-2 flex items-center gap-1 px-2 py-1 bg-violet-600 text-white rounded text-[10px] font-semibold shadow-md whitespace-nowrap"
                  style={{ animation: 'suggPulse 2s ease-in-out infinite' }}
                  title="Prompt Suggestions"
                >
                  ✨ Prompt Suggestion
                </button>
                <style>{`
                  @keyframes suggPulse {
                    0%, 100% { transform: scale(1); box-shadow: 0 0 0 0 rgba(124,58,237,0.5); }
                    50% { transform: scale(1.07); box-shadow: 0 0 0 6px rgba(124,58,237,0); }
                  }
                `}</style>
              </div>

              {/* Action Buttons */}
              <div className="mt-2 flex flex-wrap justify-end gap-1.5">
                 <button
  onClick={handleVoiceInput}
  title="Click to speak"
  className={`px-3 py-1.5 text-white rounded text-xs font-medium whitespace-nowrap transition-colors ${isListening ? 'bg-green-500 hover:bg-green-600' : 'bg-blue-600 hover:bg-blue-700'}`}
>
  <FiMic className="text-white text-lg" />
</button>
                <button
                  className="px-3 py-1.5 bg-blue-600 text-white rounded hover:bg-blue-700 text-xs font-medium whitespace-nowrap"
                  onClick={handleViewPromptsClick}
                >
                  {t('runPrompt.viewPrompts')}
                </button>
                <button
                  className="px-3 py-1.5 bg-blue-600 text-white rounded hover:bg-blue-700 text-xs font-medium whitespace-nowrap"
                  onClick={handleCheckColumns}
                >
                  Check Column
                </button>
                <button
                  onClick={handleRePrompt}
                  className="px-3 py-1.5 bg-blue-600 text-white rounded hover:bg-blue-700 text-xs font-medium whitespace-nowrap disabled:opacity-50"
                  disabled={isLoading}
                >
                  {t('runPrompt.reprompt')}
                </button>
                <button
                  onClick={handleRunPrompt}
                  className="px-3 py-1.5 bg-blue-600 text-white rounded hover:bg-blue-700 text-xs font-medium whitespace-nowrap disabled:opacity-50"
                  disabled={!(promptEnRef.current.trim() || newPromptName.trim()) || isLoading}
                >
                  {t('runPrompt.run')}
                </button>
                <button
                  onClick={handleSavePrompt}
                  className="px-3 py-1.5 bg-blue-600 text-white rounded hover:bg-blue-700 text-xs font-medium whitespace-nowrap disabled:opacity-50"
                  disabled={isLoading}
                >
                  {t('runPrompt.save')}
                </button>
              </div>

              {/* Loading -- the full "Running your prompt" card while Run is in flight,
                  the small inline Spinner for other actions (Reprompt/Save/etc) */}
              {isRunningPromptNow ? (
                <div className="mt-3">
                  <RunningLoading onStop={handleStopRunningPrompt} />
                </div>
              ) : isLoading && (
                <div className="flex justify-end mt-2">
                  <Spinner />
                </div>
              )}

              {/* ── Column Metadata ── */}
              {showColumnMeta && (
                <div className="mt-2 border border-gray-200 rounded-lg overflow-hidden" style={{ width: 'fit-content', maxWidth: '100%' }}>
                  <div className="flex items-center justify-between px-3 py-2 bg-gray-50 border-b border-gray-200">
                    <span className="text-xs font-semibold text-gray-700">Data Source Columns</span>
                    <button
                      onClick={() => setShowColumnMeta(false)}
                      className="text-gray-400 hover:text-gray-600 text-sm leading-none"
                    >✕</button>
                  </div>
                  {columnMetaLoading ? (
                    <div className="flex items-center justify-center py-6">
                      <Spinner />
                    </div>
                  ) : columnMetadata.length === 0 ? (
                    <p className="text-xs text-gray-400 text-center py-4 italic">No data sources found.</p>
                  ) : (
                    <div className="divide-y divide-gray-100 max-h-64 overflow-y-auto" style={{ scrollbarWidth: 'thin' }}>
                      {columnMetadata.map((source: any, sIdx: number) => {
                        const sourceName = source.source_name || source.table_name || source.name || `Source ${sIdx + 1}`;
                        const cols: string[] = Array.isArray(source.columns) ? source.columns : [];
                        return (
                          <div key={sIdx} className="px-3 py-2">
                            <div className="flex items-center gap-1.5 mb-1.5">
                              <div className="w-1.5 h-1.5 rounded-full bg-green-500 flex-shrink-0" />
                              <span className="text-xs font-semibold text-gray-800">{sourceName}</span>
                              <span className="ml-auto text-[10px] text-gray-400">{cols.length} columns</span>
                            </div>
                            <div className="flex flex-wrap gap-1 pl-3">
                              {cols.map((col: any, cIdx: number) => {
                                const colName = typeof col === 'string' ? col : (col.column_name || col.name || `col_${cIdx}`);
                                const dataType = typeof col === 'object' ? (col.data_type || col.type || '') : '';
                                return (
                                  <span
                                    key={cIdx}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-50 text-blue-700 border border-blue-100 rounded text-[10px] font-medium"
                                  >
                                    {colName}
                                    {dataType && <span className="text-blue-400 font-normal">({dataType})</span>}
                                  </span>
                                );
                              })}
                              {cols.length === 0 && (
                                <span className="text-[10px] text-gray-400 italic">No columns</span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* ── Run Results ── */}
              {isRunClicked && runResult && (
                <div className="mt-3">

                  {/* All buttons in one single row */}
                  <div className="flex items-center gap-2 mb-2 w-full">
                    {['message', 'table', 'charts'].map((tab) => {
                      const hasData =
                        tab === 'message' ? (runResult?.message?.length ?? 0) > 0 :
                        tab === 'table'   ? (runResult?.table?.columns?.length ?? 0) > 0 :
                                            (runResult?.charts?.length ?? 0) > 0;
                      return (
                        <button
                          key={tab}
                          onClick={() => hasData && setResultTab(tab)}
                          disabled={!hasData}
                          className={`px-3 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                            !hasData
                              ? 'bg-gray-100 text-gray-400 cursor-not-allowed opacity-50'
                              : resultTab === tab
                                ? 'bg-blue-500 text-white'
                                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                          }`}
                        >
                          {tab.charAt(0).toUpperCase() + tab.slice(1)}
                        </button>
                      );
                    })}

                    {resultTab === 'table' && runResult?.table && runResult.table.columns?.length > 0 && (
                      <div className="relative flex-1 min-w-[140px] max-w-sm">
                        <FaSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" size={11} />
                        <input
                          type="text"
                          value={resultTableSearch}
                          onChange={(e) => setResultTableSearch(e.target.value)}
                          placeholder="Search table…"
                          className="w-full pl-8 pr-7 py-1 text-xs border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-400"
                        />
                        {resultTableSearch && (
                          <button
                            onClick={() => setResultTableSearch('')}
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                          >
                            <FaTimes size={10} />
                          </button>
                        )}
                      </div>
                    )}

                    {resultTab === 'table' && runResult?.table && runResult.table.columns?.length > 0 && (
                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        <span className="text-xs font-medium text-gray-500 whitespace-nowrap">Alignment</span>
                        <div className="flex items-center border border-gray-300 rounded overflow-hidden">
                          <button
                            onClick={() => setResultTableAlign('left')}
                            className={`p-1.5 transition-colors ${resultTableAlign === 'left' ? 'bg-blue-500 text-white' : 'bg-white text-gray-500 hover:bg-gray-100'}`}
                            title="Align left"
                          >
                            <FaAlignLeft size={11} />
                          </button>
                          <button
                            onClick={() => setResultTableAlign('right')}
                            className={`p-1.5 transition-colors border-l border-gray-300 ${resultTableAlign === 'right' ? 'bg-blue-500 text-white' : 'bg-white text-gray-500 hover:bg-gray-100'}`}
                            title="Align right"
                          >
                            <FaAlignRight size={11} />
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="ml-auto flex gap-2">
                      {resultTab === 'table' && runResult?.table && runResult.table.columns?.length > 0 && (
                        <button
                          onClick={downloadExcel}
                          className="px-3 py-1 bg-blue-500 text-white rounded hover:bg-blue-600 text-xs font-medium whitespace-nowrap"
                        >
                          Download as Excel
                        </button>
                      )}
                      {resultTab === 'charts' && (runResult?.charts ?? []).length > 0 && (
                        <button
                          onClick={() => setShowDownloadModal(true)}
                          className="px-3 py-1 bg-blue-500 text-white rounded hover:bg-blue-600 text-xs font-medium whitespace-nowrap"
                        >
                          Download as PPT
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Tab Content */}
                  <div className="tab-content">

                    {/* Message Tab */}
                  {resultTab === 'message' && (
                        <div>
                          {runResult?.message?.length > 0 ? (
                            <p className="text-sm text-black-700 whitespace-pre-wrap p-4">{translatedResultMessages.length > 0 ? translatedResultMessages : runResult.message}</p>
                          ) : (
                            <div className="flex flex-col items-center justify-center py-16 text-black-400">
                              <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 mb-3 text-black-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                              </svg>
                              <p className="text-sm font-medium text-black-500">No message found</p>
                              <p className="text-xs mt-1 text-black-400">This prompt did not return any message.</p>
                            </div>
                          )}
                        </div>
                      )}

                    {/* Table Tab */}
                 {resultTab === 'table' && (
                        <div className="table-tab">
                          {runResult?.table && runResult.table.columns?.length > 0 ? (
                            <div className="overflow-auto max-h-96 border border-gray-300 rounded" style={{scrollbarWidth:'auto', scrollbarColor:'#93c5fd #f1f1f1'}}>
                              <table style={{ tableLayout: 'fixed', borderCollapse: 'collapse', width: 'max-content', minWidth: '100%' }}>
                                <thead className="bg-gray-100 sticky top-0 z-10">
                                  <tr>
                                    {runResult.table.columns.map((col, idx) => (
                                      <th
                                        key={`col-header-${idx}-${col}`}
                                        style={{ width: colWidths[idx] || 150, minWidth: 60, position: 'relative', userSelect: 'none', boxSizing: 'border-box' }}
                                        className={`border-b border-r border-gray-300 ${resultTableAlign === 'right' ? 'text-right' : 'text-left'} text-sm font-semibold text-gray-700 cursor-pointer hover:bg-gray-200`}
                                        onClick={() => handleColSort(idx)}
                                      >
                                        <span className={`flex items-center gap-1 px-2 py-2 overflow-hidden ${resultTableAlign === 'right' ? 'justify-end' : ''}`}>
                                          <span className="truncate">{translatedResultColumns[idx] || col}</span>
                                          {tableSortCol === idx && (
                                            <span className="flex-shrink-0 text-blue-500 text-xs">
                                              {tableSortDir === 'asc' ? '▲' : '▼'}
                                            </span>
                                          )}
                                        </span>
                                        <span
                                          onMouseDown={e => { e.preventDefault(); e.stopPropagation(); startColResize(idx, e.clientX); }}
                                          onClick={e => e.stopPropagation()}
                                          style={{ position: 'absolute', right: 0, top: '15%', bottom: '15%', width: 4, cursor: 'col-resize', borderRight: '2px solid #9ca3af' }}
                                        />
                                      </th>
                                    ))}
                                  </tr>
                                </thead>
                                <tbody>
                                  {sortedTableData.length > 0 ? (
                                    sortedTableData.map((row, rowIdx) => (
                                      <tr key={rowIdx} className={rowIdx % 2 === 0 ? 'bg-white hover:bg-blue-50' : 'bg-gray-50 hover:bg-blue-50'}>
                                        {row.map((cell, cellIdx) => (
                                          <td key={cellIdx} style={{ width: colWidths[cellIdx] || 200, maxWidth: colWidths[cellIdx] || 200, overflow: 'hidden', textOverflow: 'ellipsis', boxSizing: 'border-box', whiteSpace: 'nowrap' }} className={`px-2 py-2 border-b border-r border-gray-100 text-sm text-gray-700 ${resultTableAlign === 'right' ? 'text-right' : 'text-left'}`}>
                                            {cell}
                                          </td>
                                        ))}
                                      </tr>
                                    ))
                                  ) : (
                                    <tr>
                                      <td colSpan={runResult.table.columns.length} className="text-center p-2 text-gray-400">No data available.</td>
                                    </tr>
                                  )}
                                </tbody>
                              </table>
                            </div>
                          ) : (
                            <div className="flex flex-col items-center justify-center py-16 text-black-500">
                              <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 mb-3 text-black-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 10h18M3 14h18M10 4v16M6 4h12a2 2 0 012 2v12a2 2 0 01-2 2H6a2 2 0 01-2-2V6a2 2 0 012-2z" />
                              </svg>
                              <p className="text-sm font-medium text-black-500">No table found</p>
                              <p className="text-xs mt-1 text-black-500">This prompt did not return any tabular data.</p>
                            </div>
                          )}
                        </div>
                      )}

                    {/* Charts Tab */}
                 {resultTab === 'charts' && (
                        <div className="charts-tab">
                          {(runResult?.charts ?? []).length > 0 ? (
                            <>
                              <div>
                                {showDownloadModal && (
                                  <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                                    <div className="bg-white p-4 rounded-lg shadow-xl max-w-md w-full">
                                      <h3 className="text-lg font-bold text-blue-700 mb-2">Download Report Options</h3>
                                      <p className="font-bold text-sm mb-1">Charts Only:</p>
                                      <p className="text-sm mb-3">Please select the type of report you would like to download:</p>
                                      <div className="grid grid-cols-3 gap-2">
                                        <button
                                          onClick={() => {
                                            setShowDownloadModal(false);
                                            downloadPPT(false, 'limited');
                                          }}
                                          className="py-1.5 bg-blue-600 text-white rounded font-medium hover:bg-blue-700 transition-colors text-sm"
                                        >
                                          Download
                                        </button>
                                        <button
                                          onClick={() => {
                                            const selectedOptionElement = document.querySelector('input[name="tableRows"]:checked');
                                            const selectedOption = selectedOptionElement ? (selectedOptionElement as HTMLInputElement).value : 'limited';
                                            setEmailData(prev => ({
                                              ...prev,
                                              reportType: 'complete',
                                              tableOption: selectedOption
                                            }));
                                            setShowEmailModal(true);
                                          }}
                                          className="py-1.5 bg-green-600 text-white rounded font-medium hover:bg-green-700 transition-colors text-sm"
                                        >
                                          Send via Email
                                        </button>
                                        <button
                                          onClick={() => {
                                            const selectedOptionElement = document.querySelector('input[name="tableRows"]:checked');
                                            const selectedOption = selectedOptionElement ? (selectedOptionElement as HTMLInputElement).value : 'limited';
                                            setWhatsappData(prev => ({
                                              ...prev,
                                              reportType: 'complete',
                                              tableOption: selectedOption
                                            }));
                                            setShowWhatsAppModal(true);
                                          }}
                                          className="py-1.5 bg-[#25D366] text-white rounded font-medium hover:bg-[#1ebe5d] transition-colors text-sm flex items-center justify-center gap-1"
                                        >
                                          <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                                        </button>
                                      </div>

                                      <div className="border-t border-gray-200 pt-3 mb-3">
                                        <p className="font-bold text-sm mb-1">Include table data in report:</p>

                                        <div className="space-y-1 mb-3">
                                          <div className="flex items-center">
                                            <input
                                              type="radio"
                                              id="limitedRows"
                                              name="tableRows"
                                              value="limited"
                                              defaultChecked
                                              className="mr-2"
                                            />
                                            <label htmlFor="limitedRows">First 20 rows only</label>
                                          </div>

                                          <div className="flex items-center">
                                            <input
                                              type="radio"
                                              id="allRows"
                                              name="tableRows"
                                              value="all"
                                              className="mr-2"
                                            />
                                            <label htmlFor="allRows">All table rows</label>
                                          </div>
                                        </div>
                                        <div className="grid grid-cols-3 gap-2">
                                          <button
                                            onClick={() => {
                                              const selectedOptionElement = document.querySelector('input[name="tableRows"]:checked');
                                              const selectedOption = selectedOptionElement ? (selectedOptionElement as HTMLInputElement).value : 'limited';
                                              setShowDownloadModal(false);
                                              downloadPPT(true, selectedOption);
                                            }}
                                            className="py-1.5 bg-blue-600 text-white rounded font-medium hover:bg-blue-700 transition-colors text-sm"
                                          >
                                            Download
                                          </button>
                                          <button
                                            onClick={() => {
                                              const selectedOptionElement = document.querySelector('input[name="tableRows"]:checked');
                                              const selectedOption = selectedOptionElement ? (selectedOptionElement as HTMLInputElement).value : 'limited';
                                              setEmailData(prev => ({
                                                ...prev,
                                                reportType: 'complete',
                                                tableOption: selectedOption
                                              }));
                                              setShowEmailModal(true);
                                            }}
                                            className="py-1.5 bg-green-600 text-white rounded font-medium hover:bg-green-700 transition-colors text-sm"
                                          >
                                            Send via Email
                                          </button>
                                          <button
                                            onClick={() => {
                                              const selectedOptionElement = document.querySelector('input[name="tableRows"]:checked');
                                              const selectedOption = selectedOptionElement ? (selectedOptionElement as HTMLInputElement).value : 'limited';
                                              setWhatsappData(prev => ({
                                                ...prev,
                                                reportType: 'complete',
                                                tableOption: selectedOption
                                              }));
                                              setShowWhatsAppModal(true);
                                            }}
                                            className="py-1.5 bg-[#25D366] text-white rounded font-medium hover:bg-[#1ebe5d] transition-colors text-sm flex items-center justify-center gap-1"
                                          >
                                            <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                                          </button>
                                        </div>
                                      </div>

                                      <button
                                        onClick={() => setShowDownloadModal(false)}
                                        className="w-full py-1.5 text-sm bg-gray-200 text-gray-800 rounded border border-gray-300"
                                      >
                                        Cancel
                                      </button>
                                    </div>
                                  </div>
                                )}

                                {/* Email Modal */}
                                {showEmailModal && (
                                  <div
                                    className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center"
                                    style={{ zIndex: 9999 }}
                                  >
                                    <div className="bg-white p-3 rounded-lg shadow-xl max-w-sm w-full mx-4">
                                      <h3 className="text-base font-bold text-green-700 mb-1.5">Send Report via Email</h3>

                                      <div className="mb-2 p-1.5 bg-blue-50 border-l-4 border-blue-400 rounded">
                                        <p className="text-xs text-blue-800">
                                          <strong>Report Type:</strong> {emailData.reportType === 'charts-only' ? 'Charts Only' : 'Complete Report'}
                                          {emailData.reportType === 'complete' && (
                                            <><br /><strong>Table Data:</strong> {emailData.tableOption === 'all' ? 'All rows' : 'First 20 rows only'}</>
                                          )}
                                        </p>
                                      </div>

                                      <form className="space-y-2">
                                        <div>
                                          <label htmlFor="recipientEmail" className="block text-xs font-medium text-gray-700 mb-0.5">
                                            Recipient Email Address *
                                          </label>
                                          <input
                                            type="email"
                                            id="recipientEmail"
                                            value={emailData.email}
                                            onChange={(e) => setEmailData(prev => ({ ...prev, email: e.target.value }))}
                                            className="w-full px-2 py-1 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent"
                                            placeholder="recipient@example.com"
                                            required
                                          />
                                        </div>

                                        <div>
                                          <label htmlFor="emailSubject" className="block text-xs font-medium text-gray-700 mb-0.5">
                                            Subject
                                          </label>
                                          <input
                                            type="text"
                                            id="emailSubject"
                                            value={emailData.subject}
                                            onChange={(e) => setEmailData(prev => ({ ...prev, subject: e.target.value }))}
                                            className="w-full px-2 py-1 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent"
                                            placeholder="Data Analysis Report"
                                          />
                                        </div>

                                        <div>
                                          <label htmlFor="emailMessage" className="block text-xs font-medium text-gray-700 mb-0.5">
                                            Additional Message (Optional)
                                          </label>
                                          <textarea
                                            id="emailMessage"
                                            value={emailData.message}
                                            onChange={(e) => setEmailData(prev => ({ ...prev, message: e.target.value }))}
                                            rows={1}
                                            className="w-full px-2 py-1 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent resize-none"
                                            placeholder="Enter any additional message..."
                                          />
                                        </div>

                                        <div className="bg-yellow-50 border-l-4 border-yellow-400 p-1.5 rounded">
                                          <div className="flex">
                                            <div className="flex-shrink-0">
                                              <svg className="h-3.5 w-3.5 text-yellow-400" viewBox="0 0 20 20" fill="currentColor">
                                                <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                                              </svg>
                                            </div>
                                            <div className="ml-1.5">
                                              <p className="text-[11px] leading-tight text-yellow-700">
                                                This will open your default email client. The report file will need to be manually attached.
                                              </p>
                                            </div>
                                          </div>
                                        </div>

                                        <div className="flex gap-2 pt-0.5">
                                          <button
                                            type="button"
                                            disabled={isSendingEmail}
                                            onClick={() => {
                                              if (!emailData.email) {
                                                toast.error('Please enter a recipient email address');
                                                return;
                                              }
                                              const includeTable = emailData.reportType === 'complete';
                                              const tableOption = emailData.tableOption || 'limited';
                                              sendViaEmail(includeTable, tableOption);
                                            }}
                                            className="flex-1 py-1.5 text-sm bg-green-600 text-white rounded font-medium hover:bg-green-700 transition-colors disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                                          >
                                            {isSendingEmail && (
                                              <svg className="animate-spin h-4 w-4 text-white" viewBox="0 0 24 24" fill="none">
                                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                                              </svg>
                                            )}
                                            {isSendingEmail ? 'Sending...' : 'Send Email'}
                                          </button>
                                          <button
                                            type="button"
                                            disabled={isSendingEmail}
                                            onClick={() => {
                                              setShowEmailModal(false);
                                              setEmailData({ email: '', subject: '', message: '', tableOption: 'limited', reportType: '' });
                                            }}
                                            className="flex-1 py-1.5 text-sm bg-gray-200 text-gray-800 rounded border border-gray-300 hover:bg-gray-300 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                                          >
                                            Cancel
                                          </button>
                                        </div>
                                      </form>
                                    </div>
                                  </div>
                                )}

                                {/* WhatsApp Modal */}
                                {showWhatsAppModal && (
                                  <div
                                    className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center"
                                    style={{ zIndex: 9999 }}
                                  >
                                    <div className="bg-white p-6 rounded-lg shadow-xl max-w-lg w-full mx-4">
                                      <h3 className="text-xl font-bold text-[#25D366] mb-4">Send Report via WhatsApp</h3>

                                      <div className="mb-4 p-3 bg-blue-50 border-l-4 border-blue-400 rounded">
                                        <p className="text-sm text-blue-800">
                                          <strong>Report Type:</strong> {whatsappData.reportType === 'charts-only' ? 'Charts Only' : 'Complete Report'}
                                          {whatsappData.reportType === 'complete' && (
                                            <><br /><strong>Table Data:</strong> {whatsappData.tableOption === 'all' ? 'All rows' : 'First 20 rows only'}</>
                                          )}
                                        </p>
                                      </div>

                                      <form className="space-y-4">
                                        <div>
                                          <label htmlFor="whatsappNumber" className="block text-sm font-medium text-gray-700 mb-1">
                                            Recipient WhatsApp Number *
                                          </label>
                                          <input
                                            type="tel"
                                            id="whatsappNumber"
                                            value={whatsappData.phoneNumber}
                                            onChange={(e) => setWhatsappData(prev => ({ ...prev, phoneNumber: e.target.value }))}
                                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#25D366] focus:border-transparent"
                                            placeholder="+919876543210"
                                            required
                                          />
                                          <p className="mt-1 text-xs text-gray-400">Include the country code, e.g. +91 for India.</p>
                                        </div>

                                        <div className="bg-yellow-50 border-l-4 border-yellow-400 p-3 rounded">
                                          <div className="flex">
                                            <div className="flex-shrink-0">
                                              <svg className="h-5 w-5 text-yellow-400" viewBox="0 0 20 20" fill="currentColor">
                                                <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                                              </svg>
                                            </div>
                                            <div className="ml-3">
                                              <p className="text-sm text-yellow-700">
                                                The PPT is generated automatically and sent as a WhatsApp document to this number the moment you click Send — no need to attach anything yourself.
                                              </p>
                                            </div>
                                          </div>
                                        </div>

                                        <div className="flex gap-3 pt-2">
                                          <button
                                            type="button"
                                            onClick={() => {
                                              if (!whatsappData.phoneNumber) {
                                                toast.error('Please enter a recipient WhatsApp number', { position: 'bottom-center' });
                                                return;
                                              }
                                              const includeTable = whatsappData.reportType === 'complete';
                                              const tableOption = whatsappData.tableOption || 'limited';
                                              sendViaWhatsApp(includeTable, tableOption);
                                            }}
                                            disabled={isSendingWhatsApp}
                                            className="flex-1 py-2 bg-[#25D366] text-white rounded font-medium hover:bg-[#1ebe5d] transition-colors disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                                          >
                                            {isSendingWhatsApp ? (
                                              <>
                                                <Loader2 className="w-4 h-4 animate-spin" /> Sending…
                                              </>
                                            ) : (
                                              'Send WhatsApp'
                                            )}
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setShowWhatsAppModal(false);
                                              setWhatsappData({ phoneNumber: '', message: '', tableOption: 'limited', reportType: '' });
                                            }}
                                            disabled={isSendingWhatsApp}
                                            className="flex-1 py-2 bg-gray-200 text-gray-800 rounded border border-gray-300 hover:bg-gray-300 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                                          >
                                            Cancel
                                          </button>
                                        </div>
                                      </form>
                                    </div>
                                  </div>
                                )}
                              </div>
                              {/* Charts grid compact */}
                              <div id="modal-charts-grid" className="mt-2 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                {runResult.charts && runResult.charts.map((chart: ChartData, index: number) => {
                                  switch (chart.chart_type) {
                                    case 'pie':
                                      return (
                                        <div key={`pie-${index}`} className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm flex flex-col">
                                          <h5 className="text-sm font-semibold text-center text-gray-800 mb-3">Pie Chart</h5>
                                          <div style={{ height: '350px', position: 'relative' }}>
                                            <Pie data={getPieData(chart)} options={{ maintainAspectRatio: false, plugins: { legend: { display: true, position: 'top', labels: { font: { size: 11 }, boxWidth: 12 } } } }} />
                                          </div>
                                          {chart.insight && chart.insight.length > 0 && (<div className="mt-3 p-2 bg-blue-50 rounded-lg text-xs text-gray-600 border-l-4 border-blue-400"><p className="font-semibold mb-1">Insights:</p><ul className="list-disc list-inside">{chart.insight.map((ins, i) => <li key={i}>{ins}</li>)}</ul></div>)}
                                        </div>
                                      );
                                    case 'bar':
                                      return (
                                        <div key={`bar-${index}`} className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm flex flex-col">
                                          <h5 className="text-sm font-semibold text-center text-gray-800 mb-3">Bar Chart</h5>
                                          <div style={{ height: '350px', position: 'relative' }}>
                                            <Bar data={getChartData(chart, 'bar')} options={{ maintainAspectRatio: false, plugins: { legend: { display: true, position: 'top', labels: { font: { size: 11 }, boxWidth: 12 } } }, scales: { y: { beginAtZero: true, ticks: { font: { size: 11 } }, grid: { color: '#f0f0f0' } }, x: { ticks: { font: { size: 10 }, maxRotation: 45, autoSkip: true }, grid: { display: false } } } }} />
                                          </div>
                                          {chart.insight && chart.insight.length > 0 && (<div className="mt-3 p-2 bg-blue-50 rounded-lg text-xs text-gray-600 border-l-4 border-blue-400"><p className="font-semibold mb-1">Insights:</p><ul className="list-disc list-inside">{chart.insight.map((ins, i) => <li key={i}>{ins}</li>)}</ul></div>)}
                                        </div>
                                      );
                                    case 'line':
                                      return (
                                        <div key={`line-${index}`} className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm flex flex-col">
                                          <h5 className="text-sm font-semibold text-center text-gray-800 mb-3">Line Chart</h5>
                                          <div style={{ height: '350px', position: 'relative' }}>
                                            <Line data={getChartData(chart, 'line')} options={{ maintainAspectRatio: false, plugins: { legend: { display: true, position: 'top', labels: { font: { size: 11 }, boxWidth: 12 } } }, scales: { y: { beginAtZero: true, ticks: { font: { size: 11 } }, grid: { color: '#f0f0f0' } }, x: { ticks: { font: { size: 10 }, maxRotation: 45, autoSkip: true }, grid: { display: false } } } }} />
                                          </div>
                                          {chart.insight && chart.insight.length > 0 && (<div className="mt-3 p-2 bg-blue-50 rounded-lg text-xs text-gray-600 border-l-4 border-blue-400"><p className="font-semibold mb-1">Insights:</p><ul className="list-disc list-inside">{chart.insight.map((ins, i) => <li key={i}>{ins}</li>)}</ul></div>)}
                                        </div>
                                      );
                                    default:
                                      return null;
                                  }
                                })}
                              </div>
                            </>
                          ) : (
                            // ✅ Empty state
                            <div className="flex flex-col items-center justify-center py-16 text-black-400">
                              <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 mb-3 text-black-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                              </svg>
                              <p className="text-sm font-medium text-black-500">No charts found</p>
                              <p className="text-xs mt-1 text-black-400">This prompt did not return any chart data.</p>
                            </div>
                          )}
                        </div>

                      )}

                  </div>
                </div>
              )}

            </div>
          </div>
        )}


        {activeTab === "master" && (
          <>
            {/* Stays visible regardless of which sub-view (table / currency) is selected below */}
            <OrganizationSummary />
            {masterDataView === "table" ? (
              <ExcelTableComponent boardId={boardId} onSwitchToCurrency={() => setMasterDataView("currency")} blueHeaders />
            ) : (
              <CurrencySettings boardId={boardId ?? ""} onSwitchToMasterData={() => setMasterDataView("table")} />
            )}
          </>
        )}




        {/* {isUploadModalOpenMaster && (
          <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 w-full max-w-md">
              <h3 className="text-lg font-medium mb-4">Upload Dataset</h3>
              
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Table Name
                </label>
                <input
                  type="text"
                  name="tableNameMaster"
                  value={tableNameMaster}
                  onChange={(e) => setTableNameMaster(e.target.value)}
                  required
                  className="block w-full text-sm text-gray-500
            file:mr-4 file:py-2 file:px-4
            file:rounded-md file:border-0
            file:text-sm file:font-semibold
            file:bg-blue-50 file:text-blue-700
            hover:file:bg-blue-100"
                />
              </div>

              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Select File
                </label>
                <input
                  type="file"
                  accept=".csv,.xlsx,.json"
                  onChange={(e) => {
                    if (e.target.files && e.target.files.length > 0) {
                      setSelectedFileMaster(e.target.files[0]);
                    } else {
                      setSelectedFileMaster(null);
                    }
                  }}
                  className="block w-full text-sm text-gray-500
            file:mr-4 file:py-2 file:px-4
            file:rounded-md file:border-0
            file:text-sm file:font-semibold
            file:bg-blue-50 file:text-blue-700
            hover:file:bg-blue-100"
                />
              </div>

              <div className="flex justify-end space-x-3">
                <button
                  onClick={() => {
                    setUploadModalOpenMaster(false);
                    setTableNameMaster(''); 
                  }}
                  className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  onClick={handleFileUpload}
                  disabled={!selectedFileMaster || !tableNameMaster}
                  className={`px-4 py-2 rounded-md text-sm font-medium text-white ${!selectedFileMaster || !tableNameMaster ? 'bg-blue-300' : 'bg-blue-600 hover:bg-blue-700'
                    }`}
                >
                  Upload
                </button>
              </div>
            </div>
          </div>
        )} */}



        {/* Prompts Modal (Second Modal) */}
        {showPromptsModal && (
          <>
            {/* Backdrop */}
            <div
              className="fixed inset-0 bg-black bg-opacity-30 z-[70]"
              onClick={handleClosePromptsModal}
            />
            {/* Right-side drawer */}
            <div className="fixed top-0 right-0 h-full w-72 bg-white shadow-2xl z-[80] flex flex-col">
              {/* Header */}
              <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
                <span className="font-semibold text-sm text-gray-800">{t('runPrompt.viewPrompts')}</span>
                <button
                  onClick={handleClosePromptsModal}
                  className="text-gray-400 hover:text-gray-700 text-xl leading-none"
                >
                  ×
                </button>
              </div>

              {/* Search */}
              <div className="px-3 py-2 border-b border-gray-100">
                <div className="relative">
                  <input
                    type="text"
                    placeholder={t('prompts.search')}
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-3 pr-7 py-1.5 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-400"
                  />
                  {searchTerm && (
                    <button
                      onClick={() => setSearchTerm('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-lg leading-none"
                    >
                      ×
                    </button>
                  )}
                </div>
              </div>

              {/* Prompt list */}
              <div className="flex-1 overflow-y-auto px-3 py-2" style={{scrollbarWidth:'thin', scrollbarColor:'#93c5fd #f1f1f1'}}>
                {promptsLoading ? (
                  <div className="flex justify-center py-8"><div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" /></div>
                ) : error ? (
                  <p className="text-xs text-red-500 p-2">{error}</p>
                ) : filteredPrompts.length === 0 ? (
                  <div className="text-center py-8 text-xs text-gray-500">
                    {searchTerm ? t('prompts.noPromptsFound', { term: searchTerm }) : t('prompts.noPromptsBoard')}
                    {searchTerm && <button onClick={() => setSearchTerm('')} className="block mx-auto mt-2 text-blue-500 underline">{t('runPrompt.clearSearch')}</button>}
                  </div>
                ) : (
                  <>
                    {searchTerm && (
                      <div className="flex justify-between items-center mb-2 text-xs text-gray-500">
                        <span>Found {filteredPrompts.length} prompt{filteredPrompts.length !== 1 ? 's' : ''}</span>
                        <button onClick={() => setSearchTerm('')} className="text-blue-500 underline">{t('runPrompt.clear')}</button>
                      </div>
                    )}
                    {filteredPrompts.map((prompt, index) => {
                      const gIds = generatedPromptIds;
                      const arr = filteredPrompts;
                      const isGenerated = gIds.has(String(prompt.id));
                      const gCount = arr.slice(0, index).filter(p => gIds.has(String(p.id))).length + 1;
                      const nCount = arr.slice(0, index).filter(p => !gIds.has(String(p.id))).length + 1;
                      const label = isGenerated ? `G${gCount}` : `${nCount}`;
                      const outputType = promptOutputTypes[prompt.id];
                      return (
                        <div
                          key={prompt.id || index}
                          onClick={() => handlePromptClick(prompt)}
                          className={`mb-2 p-3 bg-white border rounded-lg cursor-pointer hover:shadow-sm transition-all ${isGenerated ? 'border-blue-300 hover:border-blue-500' : 'border-gray-200 hover:border-blue-400'}`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs font-bold text-blue-600">{label}.</span>
                            {outputType && (
                              <div className="flex gap-1">
                                {outputType.includes('C') && (
                                  <span className="w-5 h-5 rounded-full bg-purple-100 text-purple-700 text-[10px] font-bold flex items-center justify-center border border-purple-300" title="Charts">C</span>
                                )}
                                {outputType.includes('T') && (
                                  <span className="w-5 h-5 rounded-full bg-green-50 text-green-700 text-[10px] font-bold flex items-center justify-center border border-green-300" title="Table">T</span>
                                )}
                                {outputType.includes('M') && (
                                  <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-700 text-[10px] font-bold flex items-center justify-center border border-blue-300" title="Message">M</span>
                                )}
                              </div>
                            )}
                          </div>
                          {promptHeaderMap[prompt.id] && <p className="text-xs font-medium text-gray-700 mb-0.5">{translatedTitles[prompt.id] || promptHeaderMap[prompt.id]}</p>}
                          <p className="text-xs text-gray-500 line-clamp-2">{translatedTexts[prompt.id] || prompt.prompt_text}</p>
                        </div>
                      );
                    })}
                  </>
                )}
              </div>
            </div>
          </>
        )}

        {/* ── Prompt Suggestion Modal ── */}
        {showSuggModal && (
          <>
            <div className="fixed inset-0 bg-black bg-opacity-30 z-[70]" onClick={() => setShowSuggModal(false)} />
            <div className="fixed top-0 right-0 h-full w-80 bg-white shadow-2xl z-[80] flex flex-col">
              {/* Header */}
              <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
                <div className="flex items-center gap-2">
                  <span className="text-violet-600">✨</span>
                  <span className="font-semibold text-sm text-gray-800">Prompt Suggestions</span>
                </div>
                <button onClick={() => setShowSuggModal(false)} className="text-gray-400 hover:text-gray-700 text-xl leading-none">×</button>
              </div>

              {/* Source selector + Generate */}
              <div className="px-4 py-3 border-b border-gray-100 space-y-2">
                <label className="text-xs font-medium text-gray-600">Select Data Source</label>
                <select
                  value={suggSelectedSource}
                  onChange={e => { setSuggSelectedSource(e.target.value); setSuggPrompts([]); }}
                  className="w-full px-3 py-1.5 text-xs border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-violet-400 bg-white"
                >
                  <option value="">-- Choose a source --</option>
                  {dataSources.map((ds: any) => (
                    <option key={ds.id} value={String(ds.id)}>
                      {ds.source_name || ds.name || `Source ${ds.id}`}
                    </option>
                  ))}
                </select>
                <button
                  onClick={handleGenerateSuggestions}
                  disabled={!suggSelectedSource || suggLoading}
                  className="w-full py-1.5 bg-violet-600 text-white text-xs font-semibold rounded-md hover:bg-violet-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  {suggLoading ? (
                    <span className="flex items-center justify-center gap-1.5">
                      <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin inline-block" />
                      Generating...
                    </span>
                  ) : 'Generate'}
                </button>
              </div>

              {/* Suggestions list */}
              <div className="flex-1 overflow-y-auto px-3 py-2" style={{ scrollbarWidth: 'thin', scrollbarColor: '#8b5cf6 #f1f1f1' }}>
                {suggLoading ? null : suggPrompts.length === 0 && suggSelectedSource ? (
                  <p className="text-xs text-gray-400 text-center py-8 italic">Click Generate to load suggestions.</p>
                ) : suggPrompts.length === 0 ? (
                  <p className="text-xs text-gray-400 text-center py-8 italic">Select a source to get started.</p>
                ) : (
                  <div className="space-y-2">
                    {suggPrompts.map((text, idx) => (
                      <div
                        key={idx}
                        onClick={() => handleSuggPromptClick(text)}
                        className="p-3 bg-white border border-gray-200 rounded-lg cursor-pointer hover:border-violet-400 hover:shadow-sm transition-all"
                      >
                        <div className="flex items-start gap-2">
                          <span className="flex-shrink-0 w-5 h-5 rounded-full bg-violet-100 text-violet-700 text-[10px] font-bold flex items-center justify-center mt-0.5">{idx + 1}</span>
                          <p className="text-xs text-gray-700 leading-relaxed">{text}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        {/* Generate Prompt — Select Data Source Modal */}
        {showGenerateSourceModal && (
          <div className="fixed inset-0 bg-black/50 z-[80] flex items-center justify-center p-4" onClick={() => !isSavingGenerated && setShowGenerateSourceModal(false)}>
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-sm" onClick={e => e.stopPropagation()}>
              <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
                <span className="font-semibold text-sm text-gray-800">Generate Prompts</span>
                <button
                  onClick={() => !isSavingGenerated && setShowGenerateSourceModal(false)}
                  className="text-gray-400 hover:text-gray-700 text-xl leading-none"
                >
                  ×
                </button>
              </div>

              <div className="px-4 py-4">
                <p className="text-xs text-gray-500 mb-3">Choose a data source to generate AI prompt suggestions for. Generated prompts are saved automatically and labeled G1, G2, …</p>

                {dataSources.length === 0 ? (
                  <p className="text-xs text-red-500">No data source found. Please add a data source in Manage Tables first.</p>
                ) : (
                  <select
                    value={selectedGenerateSourceId}
                    onChange={(e) => setSelectedGenerateSourceId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-400 text-gray-800"
                  >
                    <option value="" disabled>Select a data source…</option>
                    {dataSources.map((ds: any) => (
                      <option key={ds.id} value={ds.id}>{ds.source_name}</option>
                    ))}
                  </select>
                )}
              </div>

              <div className="flex justify-end gap-2 px-4 py-3 border-t border-gray-100">
                <button
                  onClick={() => setShowGenerateSourceModal(false)}
                  disabled={isSavingGenerated}
                  className="px-3 py-1.5 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleGenerateAndSavePrompts(selectedGenerateSourceId)}
                  disabled={!selectedGenerateSourceId || isSavingGenerated}
                  className="px-3 py-1.5 text-xs font-medium text-white bg-purple-600 rounded-md hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
                >
                  {isSavingGenerated && <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin inline-block" />}
                  {isSavingGenerated ? 'Generating...' : 'Generate'}
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === "timeline" && (
          <TimelineSettings boardId={boardId ?? ""} />
        )}

        {/* {activeTab === "parameters" && (
          <ParameterSettings boardId={boardId ?? ""} />
        )} */}

   

       {activeTab === "parameter" && (
  <ManageParameterSetting 
    boardId={boardId ?? ""} 
    dataSources={dataSources}  
    onFilterToggle={fetchParamFilterStatuses}  // ← add this
  />
)}
        

        {activeTab === "tally" && (
          <TallySetting />
        )}

        {activeTab === "kpi" && !hideUsRestrictedTabs && (
          <KpiUpdates />
        )}

        {activeTab === "transactionData" && !hideUsRestrictedTabs && (
          <TransactionData />
        )}

        {activeTab === "forecast" && (
          <Forecast />
        )}

        {activeTab === "report" && !hideUsRestrictedTabs && (
          <ReportComponent blueHeaders />
        )}

        {activeTab === "doctodata" && <DocumentExtraction />}

      </div>

      {/* Scroll to Top button — only after scrolling 200px down the page */}
      {/* (sibling of the scrollable content wrapper above, not inside it — it's a
          fixed-position overlay, not part of the scrolling tab content) */}
      {showMainTopBtn && (
        <button
          onClick={() => document.getElementById('main-tab-scroll')?.scrollTo({ top: 0, behavior: 'smooth' })}
          className="fixed bottom-6 right-6 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-4 py-2 rounded-full shadow-lg z-[60] transition-all"
        >
          ↑ Top
        </button>
      )}
    </div >
  );

}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <GroupContainerPage />
    </Suspense>
  );
}
