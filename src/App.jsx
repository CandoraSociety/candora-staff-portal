import { Toaster } from "@/components/ui/toaster"
import { Toaster as SonnerToaster } from "@/components/ui/sonner"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes, Navigate } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import ProtectedRoute from '@/components/ProtectedRoute';
import KeepAliveOutlet from '@/components/KeepAliveOutlet';
import TrainingPill from '@/components/training/TrainingPill';
import TrainingMirror from '@/components/training/TrainingMirror';
import TrainingPresenter from '@/components/training/TrainingPresenter';
import TrainingTourProvider from '@/components/training/TrainingTourProvider';
import GiftShopCheckinDeskProvider from '@/components/winterwonderland/GiftShopCheckinDeskProvider';
import { TabProvider } from '@/lib/tabContext';

// Public portal pages
import VolunteerPortal from '@/pages/portal/VolunteerPortal';
import StaffPortal from '@/pages/portal/StaffPortal';
import PathwaysPublicIntake from '@/pages/portal/PathwaysPublicIntake';
import EmpowerUPublicApplication from '@/pages/portal/EmpowerUPublicApplication';
import SelfRegister from '@/pages/portal/SelfRegister';
import GiftShopInvite from '@/pages/portal/GiftShopInvite';
import CampaignPublicPage from '@/pages/portal/CampaignPublicPage';
import InterviewGuide from '@/pages/portal/InterviewGuide';
import GeneralDonationPage from '@/pages/portal/GeneralDonationPage';
import CommunitySurvey from '@/pages/portal/CommunitySurvey';
import DonorPreferences from '@/pages/portal/DonorPreferences';
import GiftThankYou from '@/pages/portal/GiftThankYou';
import CampaignGiftCardPage from '@/pages/portal/CampaignGiftCardPage';
import CampaignCertificatePage from '@/pages/portal/CampaignCertificatePage';
import CustomerKiosk from '@/pages/portal/CustomerKiosk';
import FillableMinutesPublic from '@/pages/board/FillableMinutesPublic';
import BoardLogin from '@/pages/BoardLogin';
import { isBoardPortalTab } from '@/lib/boardPortal';

// Job Lab — a separate, external employment-centre portal. It has its own
// participant sign-in and never reads anything from the staff portal.
import JobLabProvider from '@/components/joblab/JobLabProvider';
import JobLabGuard from '@/components/joblab/JobLabGuard';
import JobLabLayout from '@/components/joblab/JobLabLayout';
import JobLabEntry from '@/pages/joblab/JobLabEntry';
import JobLabDashboard from '@/pages/joblab/JobLabDashboard';
import JobLabSearch from '@/pages/joblab/JobLabSearch';
import JobLabTracker from '@/pages/joblab/JobLabTracker';
import JobLabResumeBuilder from '@/pages/joblab/JobLabResumeBuilder';
import JobLabCareerPath from '@/pages/joblab/JobLabCareerPath';
import JobLabResources from '@/pages/joblab/JobLabResources';
import JobLabProfile from '@/pages/joblab/JobLabProfile';

// Auth pages
import Login from '@/pages/Login';
import Register from '@/pages/Register';
import ForgotPassword from '@/pages/ForgotPassword';
import ResetPassword from '@/pages/ResetPassword';
import Mfa from '@/pages/Mfa';

// Layout
import AppLayout from '@/components/layout/AppLayout';

// Pages
import Dashboard from '@/pages/Dashboard';
import Portal from '@/pages/Portal';
import WidgetCustomization from '@/pages/WidgetCustomization';
import MeetingManager from '@/pages/MeetingManager';
import EmailAssistant from '@/pages/emailassistant/EmailAssistant';

// NexusHR
import NexusLayout from '@/components/nexushr/NexusLayout';
import NexusDashboard from '@/pages/nexushr/NexusDashboard';
import NexusEmployees from '@/pages/nexushr/NexusEmployees';
import NexusPerformanceReviews from '@/pages/nexushr/NexusPerformanceReviews';
import NexusIncidents from '@/pages/nexushr/NexusIncidents';
import NexusTraining from '@/pages/nexushr/NexusTraining';
import NexusDocuments from '@/pages/nexushr/NexusDocuments';
import NexusContracts from '@/pages/nexushr/NexusContracts';
import NexusCorrectiveActions from '@/pages/nexushr/NexusCorrectiveActions';
import NexusLegalCases from '@/pages/nexushr/NexusLegalCases';
import NexusCareerPlans from '@/pages/nexushr/NexusCareerPlans';
import NexusPayGrid from '@/pages/nexushr/NexusPayGrid';
import NexusServiceAwards from '@/pages/nexushr/NexusServiceAwards';
import NexusTimeLogs from '@/pages/nexushr/NexusTimeLogs';
import NexusTimesheets from '@/pages/nexushr/NexusTimesheets';
import NexusRecognition from '@/pages/nexushr/NexusRecognition';
import NexusOnboarding from '@/pages/nexushr/NexusOnboarding';
import NexusEmailEmployees from '@/pages/nexushr/NexusEmailEmployees';
import NexusEmployeeProfile from '@/pages/nexushr/NexusEmployeeProfile';

// Volunteer Manager
import VolunteerMgrLayout from '@/components/volunteermgr/VolunteerMgrLayout';
import VolunteerMgrDashboard from '@/pages/volunteermgr/VolunteerMgrDashboard';
import VolunteerMgrVolunteers from '@/pages/volunteermgr/VolunteerMgrVolunteers';
import VolunteerMgrEvents from '@/pages/volunteermgr/VolunteerMgrEvents';
import VolunteerMgrEventDetail from '@/pages/volunteermgr/VolunteerMgrEventDetail';
import VolunteerMgrImport from '@/pages/volunteermgr/VolunteerMgrImport';
import VolunteerMgrEmail from '@/pages/volunteermgr/VolunteerMgrEmail';
import VolunteerMgrPositions from '@/pages/volunteermgr/VolunteerMgrPositions';
import VolunteerMgrTimeLogs from '@/pages/volunteermgr/VolunteerMgrTimeLogs';
import VolunteerMgrTraining from '@/pages/volunteermgr/VolunteerMgrTraining';
import VolunteerMgrRecognition from '@/pages/volunteermgr/VolunteerMgrRecognition';
import VolunteerMgrDocuments from '@/pages/volunteermgr/VolunteerMgrDocuments';
import VolunteerMgrApprovals from '@/pages/volunteermgr/VolunteerMgrApprovals';
import VolunteerMgrProfile from '@/pages/volunteermgr/VolunteerMgrProfile';
import VolunteerMgrBirthdays from '@/pages/volunteermgr/VolunteerMgrBirthdays';
import VolunteerMgrMilestones from '@/pages/volunteermgr/VolunteerMgrMilestones';
import VolunteerMgrSchedule from '@/pages/volunteermgr/VolunteerMgrSchedule';
import VolunteerMgrStaffRequests from '@/pages/volunteermgr/VolunteerMgrStaffRequests';

// Admin pages
import AdminDashboard from '@/pages/admin/AdminDashboard';
import ManageCards from '@/pages/admin/ManageCards';
import ManageWidgets from '@/pages/admin/ManageWidgets';
import UsersAccess from '@/pages/admin/UsersAccess';
import Announcements from '@/pages/admin/Announcements';
import OrgSettingsPage from '@/pages/admin/OrgSettingsPage';
import ExternalAccounts from '@/pages/admin/ExternalAccounts';
import TrainingHub from '@/pages/admin/TrainingHub';
import TrainingDayPlanner from '@/pages/admin/TrainingDayPlanner';
import TrainingDayPlanEditor from '@/pages/admin/TrainingDayPlanEditor';
import UserSettings from '@/pages/UserSettings';
import StaffPortalTraining from '@/pages/StaffPortalTraining';
import ReimbursementRequests from '@/pages/ReimbursementRequests';
import CandoraCCReceipts from '@/pages/CandoraCCReceipts';
import VacationTimeOffRequest from '@/pages/VacationTimeOffRequest';
import SickTimePersonalDay from '@/pages/SickTimePersonalDay';
import Timesheets from '@/pages/Timesheets';
import TeamSchedule from '@/pages/TeamSchedule';

// Pathways CM - Case Management
import PathwaysLayout from '@/components/pathways/PathwaysLayout';
import PathwaysHome from '@/pages/pathways/PathwaysHome';
import PathwaysIntake from '@/pages/pathways/PathwaysIntake';
import PathwaysWorkerDashboard from '@/pages/pathways/PathwaysWorkerDashboard';
import PathwaysMasterList from '@/pages/pathways/PathwaysMasterList';
import PathwaysClientProfile from '@/pages/pathways/PathwaysClientProfile';
import PathwaysReports from '@/pages/pathways/PathwaysReports';
import PathwaysSupervisor from '@/pages/pathways/PathwaysSupervisor';
import PathwaysResources from '@/pages/pathways/PathwaysResources';
import PathwaysCompass from '@/pages/pathways/PathwaysCompass';
import PathwaysBilling from '@/pages/pathways/PathwaysBilling';
import PathwaysEmployers from '@/pages/pathways/PathwaysEmployers';
import PathwaysJobBoard from '@/pages/pathways/PathwaysJobBoard';
import PathwaysInternalTraining from '@/pages/pathways/PathwaysInternalTraining';
import PathwaysWorkshops from '@/pages/pathways/PathwaysWorkshops';
import PathwaysAssessment from '@/pages/pathways/PathwaysAssessment';

// Website Studio (public website management)
import WebsiteManagerLayout from '@/components/website/WebsiteManagerLayout';
import WebsiteHome from '@/pages/website/WebsiteHome';
import WebsiteEvents from '@/pages/website/WebsiteEvents';
import WebsitePages from '@/pages/website/WebsitePages';
import WebsiteNews from '@/pages/website/WebsiteNews';
import WebsiteSettings from '@/pages/website/WebsiteSettings';
import WebsiteFeed from '@/pages/website/WebsiteFeed';
import WebsitePrograms from '@/pages/website/WebsitePrograms';
import WebsiteRegistrations from '@/pages/website/WebsiteRegistrations';
import WebsiteVolunteers from '@/pages/website/WebsiteVolunteers';
import WebsiteLibrary from '@/pages/website/WebsiteLibrary';
import WebsiteSeo from '@/pages/website/WebsiteSeo';
import WebsiteAds from '@/pages/website/WebsiteAds';
import WebsitePresence from '@/pages/website/WebsitePresence';

// Candora File Manager
import FileManagerLayout from '@/components/filemanager/FileManagerLayout';
import FileManagerHome from '@/pages/filemanager/FileManagerHome';
import FileBrowser from '@/pages/filemanager/FileBrowser';
import FileUploadPage from '@/pages/filemanager/FileUpload';
import FileViewer from '@/pages/filemanager/FileViewer';
import FileEditor from '@/pages/filemanager/FileEditor';
import BulkUpload from '@/pages/filemanager/BulkUpload';
import Notes from '@/pages/filemanager/Notes';
import Workspace from '@/pages/filemanager/Workspace';
import Collections from '@/pages/filemanager/Collections';
import CollectionDetail from '@/pages/filemanager/CollectionDetail';
import SearchPage from '@/pages/filemanager/SearchPage';
import DevTasks from '@/pages/DevTasks';
import HowToAdmin from '@/pages/HowToAdmin';
import ESignature from '@/pages/ESignature';

// Grant / Proposal Manager
import GrantsLayout from '@/components/grants/GrantsLayout';
import GrantsHome from '@/pages/grants/GrantsHome';
import GrantsProjects from '@/pages/grants/GrantsProjects';
import GrantsNewProject from '@/pages/grants/GrantsNewProject';
import GrantsProjectDetail from '@/pages/grants/GrantsProjectDetail';
import GrantsFundingDB from '@/pages/grants/GrantsFundingDB';
import GrantsProposals from '@/pages/grants/GrantsProposals';
import GrantsSubmissions from '@/pages/grants/GrantsSubmissions';
import GrantsReports from '@/pages/grants/GrantsReports';
import GrantsFiles from '@/pages/grants/GrantsFiles';
import GrantsKnowledgeBase from '@/pages/grants/GrantsKnowledgeBase';

// Executive Director Portal
import EDLayout from '@/components/ed/EDLayout';
import EDDashboard from '@/pages/ed/EDDashboard';
import EDTasks from '@/pages/ed/EDTasks';
import EDProjects from '@/pages/ed/EDProjects';
import EDOPSP from '@/pages/ed/EDOPSP';
import EDKPIs from '@/pages/ed/EDKPIs';
import EDBudgets from '@/pages/ed/EDBudgets';
import EDOrgChart from '@/pages/ed/EDOrgChart';
import EDNotes from '@/pages/ed/EDNotes';
import EDAgendaMaker from '@/pages/ed/EDAgendaMaker';
import EDBoardReport from '@/pages/ed/EDBoardReport';
import EDTrainingPlanner from '@/pages/ed/EDTrainingPlanner';
import EDScheduleMaker from '@/pages/ed/EDScheduleMaker';
import EDCashFlow from '@/pages/ed/EDCashFlow';

// Reports Portal
import ReportingLayout from '@/components/reporting/ReportingLayout';
import ReportingHome from '@/pages/reporting/ReportingHome';
import ReportingInternal from '@/pages/reporting/ReportingInternal';
import ReportingFunder from '@/pages/reporting/ReportingFunder';
import ReportingSpecial from '@/pages/reporting/ReportingSpecial';
import ReportingAGR from '@/pages/reporting/ReportingAGR';
import ReportingAGREditor from '@/pages/reporting/ReportingAGREditor';
import ReportingAGRPreview from '@/pages/reporting/ReportingAGRPreview';
import ReportingAGRPrint from '@/pages/reporting/ReportingAGRPrint';
import ReportingAGRAnalysis from '@/pages/reporting/ReportingAGRAnalysis';
import ReportingCommunitySurvey from '@/pages/reporting/ReportingCommunitySurvey';

// Food Services
import FoodLayout from '@/components/food/FoodLayout';
import FoodDashboard from '@/pages/food/FoodDashboard';
import FoodMenu from '@/pages/food/FoodMenu';
import FoodOrders from '@/pages/food/FoodOrders';
import FoodInventory from '@/pages/food/FoodInventory';
import FoodRecipes from '@/pages/food/FoodRecipes';
import FoodCatering from '@/pages/food/FoodCatering';
import FoodCustomers from '@/pages/food/FoodCustomers';
import FoodAreaOrders from '@/pages/food/FoodAreaOrders';
import FoodAreaMenu from '@/pages/food/FoodAreaMenu';
import FoodAreaRecipes from '@/pages/food/FoodAreaRecipes';
import FoodAreaOverview from '@/pages/food/FoodAreaOverview';
import CommunityLunch from '@/pages/food/CommunityLunch';
import FoodBank from '@/pages/food/FoodBank';
import FoodInternalPlacements from '@/pages/food/FoodInternalPlacements';
import FoodSchedule from '@/pages/food/FoodSchedule';
import FoodSales from '@/pages/food/FoodSales';
import CafeDigitalMenu from '@/pages/food/CafeDigitalMenu';
import CafeMenuDisplay from '@/pages/cafe/CafeMenuDisplay';

// Catering Portal (Public)
import PublicLayout from '@/components/catering-portal/PublicLayout';
import CateringHome from '@/pages/catering-portal/CateringHome';
import CateringMenuPage from '@/pages/catering-portal/CateringMenuPage';
import OurSpaces from '@/pages/catering-portal/OurSpaces';
import BookingWizard from '@/pages/catering-portal/BookingWizard';
import MyBooking from '@/pages/catering-portal/MyBooking';
import OurStory from '@/pages/catering-portal/OurStory';


// Donor Management
import DonorsLayout from '@/components/donors/DonorsLayout';
import DonorsDashboard from '@/pages/donors/DonorsDashboard';
import DonorsList from '@/pages/donors/DonorsList';
import DonorDetail from '@/pages/donors/DonorDetail';
import DonationsPage from '@/pages/donors/Donations';
import DonationCampaignsPage from '@/pages/donors/Campaigns';
import DonorReports from '@/pages/donors/DonorReports';
import CampaignDetail from '@/pages/donors/CampaignDetail';
import DonationProducts from '@/pages/donors/DonationProducts';
import DonorsOverview from '@/pages/donors/DonorsOverview';
import DonorActionCentre from '@/pages/donors/DonorActionCentre';
import DonorGroups from '@/pages/donors/DonorGroups';
import DonorGroupDetail from '@/pages/donors/DonorGroupDetail';
import DonorAdministration from '@/pages/donors/DonorAdministration';

// Candora Board
import BoardLayout from '@/components/board/BoardLayout';
import BoardDashboard from '@/pages/board/BoardDashboard';
import BoardMeetings from '@/pages/board/BoardMeetings';
import BoardDocuments from '@/pages/board/BoardDocuments';
import BoardMembers from '@/pages/board/BoardMembers';
import BoardOnboarding from '@/pages/board/BoardOnboarding';
import BoardStrategicPlan from '@/pages/board/BoardStrategicPlan';
import BoardAssistant from '@/pages/board/BoardAssistant';
import BoardAgendaBuilder from '@/pages/board/BoardAgendaBuilder';
import BoardMinutesTaker from '@/pages/board/BoardMinutesTaker';
import BoardMinutesFillable from '@/pages/board/BoardMinutesFillable';
import BoardMotions from '@/pages/board/BoardMotions';
import BoardInCameraNotes from '@/pages/board/BoardInCameraNotes';

// Outlook Portal
import OutlookLayout from '@/components/outlook/OutlookLayout';
import OutlookDashboard from '@/pages/outlook/OutlookDashboard';

// Events/Projects/Programs Manager
import EventsMgrLayout from '@/components/eventsmgr/EventsMgrLayout';
import EventsMgrDashboard from '@/pages/eventsmgr/EventsMgrDashboard';
import EventsMgrEvents from '@/pages/eventsmgr/EventsMgrEvents';
import EventsMgrPrograms from '@/pages/eventsmgr/EventsMgrPrograms';
import EventsMgrProjects from '@/pages/eventsmgr/EventsMgrProjects';
import EventsMgrContacts from '@/pages/eventsmgr/EventsMgrContacts';
import EventsMgrResources from '@/pages/eventsmgr/EventsMgrResources';

// Marketing & Fundraising Manager
import MarketingLayout from '@/components/marketing/MarketingLayout';
import MarketingHome from '@/pages/marketing/MarketingHome';
import MarketingAssets from '@/pages/marketing/MarketingAssets';
import MarketingAiImage from '@/pages/marketing/MarketingAiImage';
import MarketingEmail from '@/pages/marketing/MarketingEmail';
import MarketingSocial from '@/pages/marketing/MarketingSocial';
import MarketingCampaigns from '@/pages/marketing/MarketingCampaigns';
import MarketingCalendar from '@/pages/marketing/MarketingCalendar';
import MarketingSEO from '@/pages/marketing/MarketingSEO';
import MarketingWebsite from '@/pages/marketing/MarketingWebsite';
import MarketingResources from '@/pages/marketing/MarketingResources';
import MarketingRequests from '@/pages/marketing/MarketingRequests';
import MarketingDonors from '@/pages/marketing/MarketingDonors';
import MarketingMedia from '@/pages/marketing/MarketingMedia';
import MarketingContent from '@/pages/marketing/MarketingContent';
import MarketingDonationPages from '@/pages/marketing/MarketingDonationPages';
import MarketingAnnualReport from '@/pages/marketing/MarketingAnnualReport';
import InterviewGuideEditor from '@/pages/marketing/InterviewGuideEditor';

// ELL (English Language Learning) Portal
import ELLLayout from '@/components/ell/ELLLayout';
import ELLDashboard from '@/pages/ell/ELLDashboard';
import ELLLearners from '@/pages/ell/ELLLearners';
import ELLClasses from '@/pages/ell/ELLClasses';
import ELLCourses from '@/pages/ell/ELLCourses';
import ELLClassDetail from '@/pages/ell/ELLClassDetail';
import ELLSchedule from '@/pages/ell/ELLSchedule';
import ELLInstructors from '@/pages/ell/ELLInstructors';
import ELLAssessments from '@/pages/ell/ELLAssessments';
import ELLWaitlist from '@/pages/ell/ELLWaitlist';

// Candora Archives
import ArchivesLayout from '@/components/archives/ArchivesLayout';
import ArchivesHome from '@/pages/archives/ArchivesHome';
import ArchivesTimeline from '@/pages/archives/ArchivesTimeline';
import ArchivesTimelineDetail from '@/pages/archives/ArchivesTimelineDetail';
import ArchivesTimelineDocument from '@/pages/archives/ArchivesTimelineDocument';
import ArchivesBios from '@/pages/archives/ArchivesBios';
import ArchivesStories from '@/pages/archives/ArchivesStories';
import ArchivesDocuments from '@/pages/archives/ArchivesDocuments';

// FRN Programs Portal
import FRNLayout from '@/components/frn/FRNLayout';
import FRNDashboard from '@/pages/frn/FRNDashboard';
import FRNParticipants from '@/pages/frn/FRNParticipants';
import FRNIntake from '@/pages/frn/FRNIntake';
import FRNPrograms from '@/pages/frn/FRNPrograms';
import FRNParticipantDetail from '@/pages/frn/FRNParticipantDetail';
import FRNAssessments from '@/pages/frn/FRNAssessments';
import FRNSessions from '@/pages/frn/FRNSessions';

// PHAC Programs Portal
import PHACLayout from '@/components/phac/PHACLayout';
import PHACDashboard from '@/pages/phac/PHACDashboard';
import PHACPrograms from '@/pages/phac/PHACPrograms';
import PHACSessions from '@/pages/phac/PHACSessions';
import PHACParticipants from '@/pages/phac/PHACParticipants';
import PHACFamilyDetail from '@/pages/phac/PHACFamilyDetail';

// Resource Worker Portal (simplified view of the Central Database)
import RWorkerLayout from '@/components/rworker/RWorkerLayout';
import RWorkerDashboard from '@/pages/rworker/RWorkerDashboard';
import RWorkerCaseManagement from '@/pages/rworker/RWorkerCaseManagement';
import RWorkerClientProfile from '@/pages/rworker/RWorkerClientProfile';
import RWorkerClientVisit from '@/pages/rworker/RWorkerClientVisit';

// Resource Centre Portal
import RCLayout from '@/components/rc/RCLayout';
import RCDashboard from '@/pages/rc/RCDashboard';
import RCClients from '@/pages/rc/RCClients';
import RCClientDetail from '@/pages/rc/RCClientDetail';
import RCIntake from '@/pages/rc/RCIntake';
import RCReferrals from '@/pages/rc/RCReferrals';
import RCIntensiveCaseManagement from '@/pages/rc/RCIntensiveCaseManagement';

// EmpowerU Portal
import EmpowerULayout from '@/components/empoweru/EmpowerULayout';
import EmpowerUDashboard from '@/pages/empoweru/EmpowerUDashboard';
import EmpowerUCohorts from '@/pages/empoweru/EmpowerUCohorts';
import EmpowerUCohortDetail from '@/pages/empoweru/EmpowerUCohortDetail';
import EmpowerUParticipants from '@/pages/empoweru/EmpowerUParticipants';
import EmpowerUWaitlist from '@/pages/empoweru/EmpowerUWaitlist';
import EmpowerUParticipantDetail from '@/pages/empoweru/EmpowerUParticipantDetail';
import EmpowerUAccountSetup from '@/pages/empoweru/EmpowerUAccountSetup';
import EmpowerUDocuments from '@/pages/empoweru/EmpowerUDocuments';
import EmpowerUFunderReports from '@/pages/empoweru/EmpowerUFunderReports';

// Childminding Portal
import ChildmindingLayout from '@/components/childminding/ChildmindingLayout';
import ChildmindingDashboard from '@/pages/childminding/ChildmindingDashboard';
import ChildmindingRecords from '@/pages/childminding/ChildmindingRecords';
import ChildmindingSchedule from '@/pages/childminding/ChildmindingSchedule';
import ChildmindingIntake from '@/pages/childminding/ChildmindingIntake';

// Pathways Childminding
import PathwaysChildminding from '@/pages/pathways/PathwaysChildminding';

// Digital Literacy Portal
import DigiLitLayout from '@/components/digilit/DigiLitLayout';
import DigiLitDashboard from '@/pages/digilit/DigiLitDashboard';
import DigiLitParticipants from '@/pages/digilit/DigiLitParticipants';
import DigiLitSessions from '@/pages/digilit/DigiLitSessions';
import DigiLitEvaluations from '@/pages/digilit/DigiLitEvaluations';

// Central Registration Portal
import CentralRegLayout from '@/components/centralreg/CentralRegLayout';
import CentralRegDashboard from '@/pages/centralreg/CentralRegDashboard';
import CentralRegPrograms from '@/pages/centralreg/CentralRegPrograms';
import CentralRegRegistrations from '@/pages/centralreg/CentralRegRegistrations';
import CentralRegWaitlists from '@/pages/centralreg/CentralRegWaitlists';
import CentralRegVolunteers from '@/pages/centralreg/CentralRegVolunteers';
import CentralRegCalendar from '@/pages/centralreg/CentralRegCalendar';
import CentralRegSelfRegRequests from '@/pages/centralreg/CentralRegSelfRegRequests';
import CentralRegTablets from '@/pages/centralreg/CentralRegTablets';
import RoomCheckIn from '@/pages/centralreg/RoomCheckIn';

// Community Programs Portal
import CommunityLayout from '@/components/community/CommunityLayout';

// Winter Wonderland Festival Portal
import WinterWonderlandLayout from '@/components/winterwonderland/WinterWonderlandLayout';
import WinterWonderlandDashboard from '@/pages/winterwonderland/WinterWonderlandDashboard';
import WinterWonderlandComponents from '@/pages/winterwonderland/WinterWonderlandComponents';
import WinterWonderlandSchedule from '@/pages/winterwonderland/WinterWonderlandSchedule';
import WinterWonderlandFundraiser from '@/pages/winterwonderland/WinterWonderlandFundraiser';
import WinterWonderlandKidsGiftShop from '@/pages/winterwonderland/WinterWonderlandKidsGiftShop';
import WinterWonderlandSantasVillage from '@/pages/winterwonderland/WinterWonderlandSantasVillage';
import WinterWonderlandSleighBells from '@/pages/winterwonderland/WinterWonderlandSleighBells';
import WinterWonderlandCommunityLunch from '@/pages/winterwonderland/WinterWonderlandCommunityLunch';
import WinterWonderlandDonationDrive from '@/pages/winterwonderland/WinterWonderlandDonationDrive';
import GiftShopChildrenWindow from '@/pages/winterwonderland/GiftShopChildrenWindow';
import GiftShopSignInWindow from '@/pages/winterwonderland/GiftShopSignInWindow';
import CommunityDashboard from '@/pages/community/CommunityDashboard';
import CommunityPrograms from '@/pages/community/CommunityPrograms';
import CommunityProgramDetail from '@/pages/community/CommunityProgramDetail';
import CommunityParticipants from '@/pages/community/CommunityParticipants';
import CommunitySessions from '@/pages/community/CommunitySessions';
import CommunityEvaluations from '@/pages/community/CommunityEvaluations';

// LMS (Learning Management System)
import LMSLayout from '@/components/lms/LMSLayout';
import LMSDashboard from '@/pages/lms/LMSDashboard';
import ModuleLibrary from '@/pages/lms/ModuleLibrary';
import ModuleAuthoring from '@/pages/lms/ModuleAuthoring';
import LMSPrograms from '@/pages/lms/Programs';

// Reception Portal
import ReceptionLayout from '@/components/reception/ReceptionLayout';
import ReceptionPortalGuard from '@/components/reception/ReceptionPortalGuard';
import ReceptionPortalLayout from '@/components/reception/ReceptionPortalLayout';

// Finance Portal
import FinanceLayout from '@/components/finance/FinanceLayout';
import FinanceDashboard from '@/pages/finance/FinanceDashboard';
import FinancePayroll from '@/pages/finance/FinancePayroll';
import FinancePathways from '@/pages/finance/FinancePathways';
import FinanceReimbursements from '@/pages/finance/FinanceReimbursements';
import FinanceMasterCard from '@/pages/finance/FinanceMasterCard';
import FinanceBudgets from '@/pages/finance/FinanceBudgets';
import FinanceFoodServices from '@/pages/finance/FinanceFoodServices';
import FinanceDonations from '@/pages/finance/FinanceDonations';
import FinanceESignatures from '@/pages/finance/FinanceESignatures';
import FinanceInvoiceGenerator from '@/pages/finance/FinanceInvoiceGenerator';
import FinanceCashFlow from '@/pages/finance/FinanceCashFlow';
import FinanceExternalAccounts from '@/pages/finance/FinanceExternalAccounts';
import ReceptionDashboard from '@/pages/reception/ReceptionDashboard';
import ReceptionAppointments from '@/pages/reception/ReceptionAppointments';
import ReceptionDropIns from '@/pages/reception/ReceptionDropIns';
import ReceptionClientVisit from '@/pages/reception/ReceptionClientVisit';
import ReceptionStaffDirectory from '@/pages/reception/ReceptionStaffDirectory';
import ReceptionProgramRegistration from '@/pages/reception/ReceptionProgramRegistration';
import ReceptionResourceFinder from '@/pages/reception/ReceptionResourceFinder';
import ReceptionUrgentAlerts from '@/pages/reception/ReceptionUrgentAlerts';
import ReceptionCustomerKiosk from '@/pages/reception/ReceptionCustomerKiosk';

// Employer Portal (isolated)
import EmployerPortalGuard from '@/components/employer-portal/EmployerPortalGuard';
import EmployerPortalLayout from '@/components/employer-portal/EmployerPortalLayout';
import EmployerLogin from '@/pages/employer-portal/EmployerLogin';
import EmployerRegister from '@/pages/employer-portal/EmployerRegister';
import EmployerForgotPassword from '@/pages/employer-portal/EmployerForgotPassword';
import EmployerDashboard from '@/pages/employer-portal/EmployerDashboard';

const AuthenticatedApp = () => {
  const { user, isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin } = useAuth();
  const location = typeof window !== 'undefined' ? window.location.pathname : '/';
  // A printer desk opened outside preview may need a separate sign-in. Keep
  // its saved desk token and destination through that sign-in only.
  const loginPath = location === '/winter-wonderland/kids-gift-shop/sign-in'
    ? `/login?returnTo=${encodeURIComponent(location + window.location.search)}` : '/login';
  const isPublicRoute = ['/login', '/register', '/forgot-password', '/reset-password', '/mfa', '/board-login', '/volunteer-portal', '/staff-portal', '/pathways-intake', '/self-register'].includes(location)
    || location.startsWith('/reception-portal')
    || location.startsWith('/catering-portal')
    || location.startsWith('/employer-portal')
    || location.startsWith('/fillable-minutes')
    || location.startsWith('/joblab')
    || location.startsWith('/cafe-menu')
    || location.startsWith('/kiosk')
    || location.startsWith('/campaign')
    || location.startsWith('/donate')
    || location.startsWith('/gift-card')
    || location.startsWith('/certificate')
    || location.startsWith('/gift-shop-invite')
    || location.startsWith('/community-survey')
    || location.startsWith('/donor-preferences')
    || location.startsWith('/interview-guide')
    || location.startsWith('/empoweru-apply');

  // Only show loading spinner for protected routes, not public auth pages
  if ((isLoadingPublicSettings || isLoadingAuth) && !isPublicRoute) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-primary flex items-center justify-center">
            <span className="text-primary-foreground font-display font-bold text-lg">C</span>
          </div>
          <div className="w-8 h-8 border-[3px] border-primary/20 border-t-primary rounded-full animate-spin"></div>
        </div>
      </div>
    );
  }

  if (authError && !isPublicRoute) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    } else if (authError.type === 'auth_required') {
      navigateToLogin();
      return null;
    }
  }

  // A board member who signed in through their portal link stays in the board
  // portal in that tab: no staff home page, no other portals.
  if (user && !isPublicRoute && !location.startsWith('/board') && (user.board_only || isBoardPortalTab())) {
    return <Navigate to="/board" replace />;
  }

  return (
    <Routes>
      {/* Public portal routes — no auth required */}
      <Route path="/board-login" element={<BoardLogin />} />
      <Route path="/volunteer-portal" element={<VolunteerPortal />} />
      <Route path="/staff-portal" element={<StaffPortal />} />
      <Route path="/pathways-intake" element={<PathwaysPublicIntake />} />

      {/* Public QR self-registration page — standalone, no auth, no app navigation */}
      <Route path="/self-register" element={<SelfRegister />} />

      {/* Kids Gift Shop private pre-registration — opened from an invitation link only */}
      <Route path="/gift-shop-invite" element={<GiftShopInvite />} />

      {/* Public community consultation survey — no login, no app chrome */}
      <Route path="/community-survey" element={<CommunitySurvey />} />
      <Route path="/community-survey/:slug" element={<CommunitySurvey />} />

      {/* Scoped public donor communication preference page — token only, no login */}
      <Route path="/donor-preferences/:token" element={<DonorPreferences />} />

      {/* Public campaign page — supporters read the appeal and give online, no login */}
      <Route path="/campaign/:slug" element={<CampaignPublicPage />} />

      {/* Interview preparation guide — opened by its own share link, no login */}
      <Route path="/interview-guide/:token" element={<InterviewGuide />} />

      {/* Public general donation page — general fund giving plus every open campaign */}
      <Route path="/donate" element={<GeneralDonationPage />} />

      {/* Where a supporter lands after paying — confirms the gift with Stripe */}
      <Route path="/donate/thank-you" element={<GiftThankYou />} />

      {/* The greeting card a supporter sent, and the certificate that goes with it */}
      <Route path="/gift-card/:token" element={<CampaignGiftCardPage />} />
      <Route path="/certificate/:token" element={<CampaignCertificatePage />} />

      {/* EmpowerU cohort application form — public link, no login required, no portal access */}
      <Route path="/empoweru-apply/:cohortId" element={<EmpowerUPublicApplication />} />

      {/* Fillable minutes — public link, no login required */}
      <Route path="/fillable-minutes/:id" element={<FillableMinutesPublic />} />

      {/* Cafe digital menu board — the screen in the cafe, no login required */}
      <Route path="/cafe-menu" element={<CafeMenuDisplay />} />

      {/* Customer kiosk tablet — public, pairs with a code from the reception portal */}
      <Route path="/kiosk" element={<CustomerKiosk />} />

      {/* External Reception portal — the same front desk, signed in by name and
          the desk PIN, with no staff account attached */}
      <Route element={<ReceptionPortalGuard />}>
        <Route element={<ReceptionPortalLayout />}>
          <Route path="/reception-portal" element={<ReceptionDashboard />} />
          <Route path="/reception-portal/appointments" element={<ReceptionAppointments />} />
          <Route path="/reception-portal/dropins" element={<ReceptionDropIns />} />
          <Route path="/reception-portal/client-visit" element={<ReceptionClientVisit />} />
          <Route path="/reception-portal/staff" element={<ReceptionStaffDirectory />} />
          <Route path="/reception-portal/registration" element={<ReceptionProgramRegistration />} />
          <Route path="/reception-portal/resources" element={<ReceptionResourceFinder />} />
          <Route path="/reception-portal/urgent" element={<ReceptionUrgentAlerts />} />
        </Route>
      </Route>

      {/* Job Lab — separate external portal with its own participant session.
          Reachable from the staff portal, but it never uses staff auth or data. */}
      <Route element={<JobLabProvider />}>
        <Route path="/joblab" element={<JobLabEntry />} />
        <Route element={<JobLabGuard />}>
          <Route element={<JobLabLayout />}>
            <Route path="/joblab/dashboard" element={<JobLabDashboard />} />
            <Route path="/joblab/job-search" element={<JobLabSearch />} />
            <Route path="/joblab/job-tracker" element={<JobLabTracker />} />
            <Route path="/joblab/resume-builder" element={<JobLabResumeBuilder />} />
            <Route path="/joblab/career-path" element={<JobLabCareerPath />} />
            <Route path="/joblab/resources" element={<JobLabResources />} />
            <Route path="/joblab/profile" element={<JobLabProfile />} />
          </Route>
        </Route>
      </Route>

      {/* Employer Portal — isolated, employer-only (login is public) */}
      <Route path="/employer-portal/login" element={<EmployerLogin />} />
      <Route path="/employer-portal/forgot-password" element={<EmployerForgotPassword />} />
      <Route path="/employer-portal/register" element={<EmployerRegister />} />
      <Route element={<EmployerPortalGuard />}>
        <Route element={<EmployerPortalLayout />}>
          <Route path="/employer-portal" element={<EmployerDashboard />} />
        </Route>
      </Route>

      {/* Catering Portal — fully public, no auth */}
      <Route element={<PublicLayout />}>
        <Route path="/catering-portal" element={<CateringHome />} />
        <Route path="/catering-portal/menu" element={<CateringMenuPage />} />
        <Route path="/catering-portal/spaces" element={<OurSpaces />} />
        <Route path="/catering-portal/book" element={<BookingWizard />} />
        <Route path="/catering-portal/my-booking" element={<MyBooking />} />
        <Route path="/catering-portal/our-story" element={<OurStory />} />
      </Route>


      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/mfa" element={<Mfa />} />
      
      <Route element={<ProtectedRoute unauthenticatedElement={<Navigate to={loginPath} replace />} />}>
        <Route element={<GiftShopCheckinDeskProvider><TrainingTourProvider><KeepAliveOutlet /><TrainingPill /><TrainingMirror /><TrainingPresenter /></TrainingTourProvider></GiftShopCheckinDeskProvider>}>
        <Route element={<AppLayout />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/portal" element={<Portal />} />
          <Route path="/meeting-manager" element={<MeetingManager />} />
          <Route path="/email-assistant" element={<EmailAssistant />} />
          <Route path="/widget-customization" element={<WidgetCustomization />} />
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/admin/cards" element={<ManageCards />} />
          <Route path="/admin/widgets" element={<ManageWidgets />} />
          <Route path="/admin/users" element={<UsersAccess />} />
          <Route path="/admin/announcements" element={<Announcements />} />
          <Route path="/admin/settings" element={<OrgSettingsPage />} />
          <Route path="/admin/external-accounts" element={<ExternalAccounts />} />
          <Route path="/admin/training" element={<TrainingHub />} />
          <Route path="/admin/training-day" element={<TrainingDayPlanner />} />
          <Route path="/admin/training-day/:id" element={<TrainingDayPlanEditor />} />
          <Route path="/user/settings" element={<UserSettings />} />
          <Route path="/reimbursement-requests" element={<ReimbursementRequests />} />
          <Route path="/candora-cc-receipts" element={<CandoraCCReceipts />} />
          <Route path="/time-off/vacation-request" element={<VacationTimeOffRequest />} />
          <Route path="/time-off/sick-personal" element={<SickTimePersonalDay />} />
          <Route path="/time-off/timesheets" element={<Timesheets />} />
          <Route path="/time-off/team" element={<TeamSchedule />} />
          <Route path="/e-signature" element={<ESignature />} />
          <Route path="/staff-training" element={<StaffPortalTraining />} />
        </Route>

        {/* Volunteer Manager - standalone layout */}
        <Route element={<VolunteerMgrLayout />}>
          <Route path="/volunteermgr" element={<VolunteerMgrDashboard />} />
          <Route path="/volunteermgr/volunteers" element={<VolunteerMgrVolunteers />} />
          <Route path="/volunteermgr/events" element={<VolunteerMgrEvents />} />
          <Route path="/volunteermgr/positions" element={<VolunteerMgrPositions />} />
          <Route path="/volunteermgr/timelogs" element={<VolunteerMgrTimeLogs />} />
          <Route path="/volunteermgr/training" element={<VolunteerMgrTraining />} />
          <Route path="/volunteermgr/recognition" element={<VolunteerMgrRecognition />} />
          <Route path="/volunteermgr/documents" element={<VolunteerMgrDocuments />} />
          <Route path="/volunteermgr/approvals" element={<VolunteerMgrApprovals />} />
          <Route path="/volunteermgr/volunteers/:id" element={<VolunteerMgrProfile />} />
          <Route path="/volunteermgr/events/:id" element={<VolunteerMgrEventDetail />} />
          <Route path="/volunteermgr/import" element={<VolunteerMgrImport />} />
          <Route path="/volunteermgr/email" element={<VolunteerMgrEmail />} />
          <Route path="/volunteermgr/birthdays" element={<VolunteerMgrBirthdays />} />
          <Route path="/volunteermgr/milestones" element={<VolunteerMgrMilestones />} />
          <Route path="/volunteermgr/schedule" element={<VolunteerMgrSchedule />} />
          <Route path="/volunteermgr/staff-requests" element={<VolunteerMgrStaffRequests />} />
        </Route>

        {/* NexusHR - standalone layout */}
        <Route element={<NexusLayout />}>
          <Route path="/nexushr" element={<NexusDashboard />} />
          <Route path="/nexushr/employees" element={<NexusEmployees />} />
          <Route path="/nexushr/reviews" element={<NexusPerformanceReviews />} />
          <Route path="/nexushr/incidents" element={<NexusIncidents />} />
          <Route path="/nexushr/training" element={<NexusTraining />} />
          <Route path="/nexushr/documents" element={<NexusDocuments />} />
          <Route path="/nexushr/contracts" element={<NexusContracts />} />
          <Route path="/nexushr/corrective-actions" element={<NexusCorrectiveActions />} />
          <Route path="/nexushr/legal" element={<NexusLegalCases />} />
          <Route path="/nexushr/career-plans" element={<NexusCareerPlans />} />
          <Route path="/nexushr/pay-grid" element={<NexusPayGrid />} />
          <Route path="/nexushr/service-awards" element={<NexusServiceAwards />} />
          <Route path="/nexushr/time-logs" element={<NexusTimeLogs />} />
          <Route path="/nexushr/timesheets" element={<NexusTimesheets />} />
          <Route path="/nexushr/recognition" element={<NexusRecognition />} />
          <Route path="/nexushr/onboarding" element={<NexusOnboarding />} />
          <Route path="/nexushr/email-employees" element={<NexusEmailEmployees />} />
          <Route path="/nexushr/employees/:id" element={<NexusEmployeeProfile />} />
        </Route>

        {/* Grant / Proposal Manager - standalone layout */}
        <Route element={<GrantsLayout />}>
          <Route path="/grants" element={<GrantsHome />} />
          <Route path="/grants/projects" element={<GrantsProjects />} />
          <Route path="/grants/projects/new" element={<GrantsNewProject />} />
          <Route path="/grants/projects/:id" element={<GrantsProjectDetail />} />
          <Route path="/grants/funding-db" element={<GrantsFundingDB />} />
          <Route path="/grants/proposals" element={<GrantsSubmissions />} />
          <Route path="/grants/reports" element={<GrantsReports />} />
          <Route path="/grants/files" element={<GrantsFiles />} />
          <Route path="/grants/knowledge" element={<GrantsKnowledgeBase />} />
        </Route>

        {/* Executive Director Portal */}
        <Route element={<EDLayout />}>
          <Route path="/ed" element={<EDDashboard />} />
          <Route path="/ed/tasks" element={<EDTasks />} />
          <Route path="/ed/projects" element={<EDProjects />} />
          <Route path="/ed/opsp" element={<EDOPSP />} />
          <Route path="/ed/kpis" element={<EDKPIs />} />
          <Route path="/ed/budgets" element={<EDBudgets />} />
          <Route path="/ed/cash-flow" element={<EDCashFlow />} />
          <Route path="/ed/org" element={<EDOrgChart />} />
          <Route path="/ed/notes" element={<EDNotes />} />
          <Route path="/ed/agendas" element={<EDAgendaMaker />} />
          <Route path="/ed/board-report" element={<EDBoardReport />} />
          <Route path="/ed/training" element={<EDTrainingPlanner />} />
          <Route path="/ed/schedule" element={<EDScheduleMaker />} />
        </Route>

        {/* Reports Portal - standalone layout */}
        <Route element={<ReportingLayout />}>
          <Route path="/reporting" element={<ReportingHome />} />
          <Route path="/reporting/internal" element={<ReportingInternal />} />
          <Route path="/reporting/funder" element={<ReportingFunder />} />
          <Route path="/reporting/special" element={<ReportingSpecial />} />
          <Route path="/reporting/agr" element={<ReportingAGR />} />
          <Route path="/reporting/agr/:id/edit" element={<ReportingAGREditor />} />
          <Route path="/reporting/agr/:id/preview" element={<ReportingAGRPreview />} />
          <Route path="/reporting/agr/:id/print" element={<ReportingAGRPrint />} />
          <Route path="/reporting/agr/analysis/:id" element={<ReportingAGRAnalysis />} />
          <Route path="/reporting/community-survey" element={<ReportingCommunitySurvey />} />
        </Route>

        {/* Food Services - standalone layout */}
        <Route element={<FoodLayout />}>
          <Route path="/food" element={<FoodDashboard />} />
          <Route path="/food/menu" element={<FoodMenu />} />
          <Route path="/food/orders" element={<FoodOrders />} />
          <Route path="/food/inventory" element={<FoodInventory />} />
          <Route path="/food/recipes" element={<FoodRecipes />} />
          <Route path="/food/catering" element={<FoodCatering />} />
          <Route path="/food/customers" element={<FoodCustomers />} />
          {/* Area-specific routes */}
          <Route path="/food/cafe-candeur" element={<FoodAreaOverview />} />
          <Route path="/food/cafe-candeur/menu" element={<FoodAreaMenu />} />
          <Route path="/food/cafe-candeur/orders" element={<FoodAreaOrders />} />
          <Route path="/food/cafe-candeur/recipes" element={<FoodAreaRecipes />} />
          <Route path="/food/cafe-candeur/digital-menu" element={<CafeDigitalMenu />} />
          <Route path="/food/auntie-bevs" element={<FoodAreaOverview />} />
          <Route path="/food/auntie-bevs/menu" element={<FoodAreaMenu />} />
          <Route path="/food/auntie-bevs/orders" element={<FoodAreaOrders />} />
          <Route path="/food/auntie-bevs/recipes" element={<FoodAreaRecipes />} />
          <Route path="/food/community-lunch" element={<CommunityLunch />} />
          <Route path="/food/community-lunch/orders" element={<FoodAreaOrders />} />
          <Route path="/food/food-bank" element={<FoodBank />} />
          <Route path="/food/sales" element={<FoodSales />} />
          <Route path="/food/schedule" element={<FoodSchedule />} />
          <Route path="/food/internal-placements" element={<FoodInternalPlacements />} />
        </Route>

        {/* Candora Board - standalone layout */}
        <Route element={<BoardLayout />}>
          <Route path="/board" element={<BoardDashboard />} />
          <Route path="/board/meetings" element={<BoardMeetings />} />
          <Route path="/board/meetings/:id/agenda" element={<BoardAgendaBuilder />} />
          <Route path="/board/meetings/:id/minutes" element={<BoardMinutesTaker />} />
          <Route path="/board/meetings/:id/fillable-minutes" element={<BoardMinutesFillable />} />
          <Route path="/board/motions" element={<BoardMotions />} />
          <Route path="/board/in-camera-notes" element={<BoardInCameraNotes />} />
          <Route path="/board/documents" element={<BoardDocuments />} />
          <Route path="/board/members" element={<BoardMembers />} />
          <Route path="/board/onboarding" element={<BoardOnboarding />} />
          <Route path="/board/strategic-plan" element={<BoardStrategicPlan />} />
          <Route path="/board/assistant" element={<BoardAssistant />} />
        </Route>

        {/* Outlook Portal - standalone layout */}
        <Route element={<OutlookLayout />}>
          <Route path="/outlook" element={<OutlookDashboard />} />
        </Route>

        {/* Events/Projects/Programs Manager - standalone layout */}
        <Route element={<EventsMgrLayout />}>
          <Route path="/eventsmgr" element={<EventsMgrDashboard />} />
          <Route path="/eventsmgr/events" element={<EventsMgrEvents />} />
          <Route path="/eventsmgr/programs" element={<EventsMgrPrograms />} />
          <Route path="/eventsmgr/projects" element={<EventsMgrProjects />} />
          <Route path="/eventsmgr/contacts" element={<EventsMgrContacts />} />
          <Route path="/eventsmgr/resources" element={<EventsMgrResources />} />
        </Route>

        {/* Marketing & Fundraising Manager - standalone layout */}
        <Route element={<MarketingLayout />}>
          <Route path="/marketing" element={<MarketingHome />} />
          <Route path="/marketing/assets" element={<MarketingAssets />} />
          <Route path="/marketing/ai-image" element={<MarketingAiImage />} />
          <Route path="/marketing/email" element={<MarketingEmail />} />
          <Route path="/marketing/social" element={<MarketingSocial />} />
          <Route path="/marketing/campaigns" element={<MarketingCampaigns />} />
          <Route path="/marketing/calendar" element={<MarketingCalendar />} />
          <Route path="/marketing/seo" element={<MarketingSEO />} />
          <Route path="/marketing/website" element={<MarketingWebsite />} />
          <Route path="/marketing/resources" element={<MarketingResources />} />
          <Route path="/marketing/requests" element={<MarketingRequests />} />
          <Route path="/marketing/donors" element={<MarketingDonors />} />
          <Route path="/marketing/media" element={<MarketingMedia />} />
          <Route path="/marketing/content" element={<MarketingContent />} />
          <Route path="/marketing/donation-pages" element={<MarketingDonationPages />} />
          <Route path="/marketing/annual-report" element={<MarketingAnnualReport />} />
          <Route path="/marketing/interview-guides/:id" element={<InterviewGuideEditor />} />
        </Route>

        {/* ELL (English Language Learning) Portal - standalone layout */}
        <Route element={<ELLLayout />}>
          <Route path="/ell" element={<ELLDashboard />} />
          <Route path="/ell/learners" element={<ELLLearners />} />
          <Route path="/ell/classes" element={<ELLClasses />} />
          <Route path="/ell/classes/:id" element={<ELLClassDetail />} />
          <Route path="/ell/courses" element={<ELLCourses />} />
          <Route path="/ell/schedule" element={<ELLSchedule />} />
          <Route path="/ell/instructors" element={<ELLInstructors />} />
          <Route path="/ell/assessments" element={<ELLAssessments />} />
          <Route path="/ell/waitlist" element={<ELLWaitlist />} />
        </Route>

        {/* Candora Archives - standalone layout */}
        <Route element={<ArchivesLayout />}>
          <Route path="/archives" element={<ArchivesHome />} />
          <Route path="/archives/timeline" element={<ArchivesTimeline />} />
          <Route path="/archives/timeline/chronicle" element={<ArchivesTimelineDocument />} />
          <Route path="/archives/timeline/:id" element={<ArchivesTimelineDetail />} />
          <Route path="/archives/bios" element={<ArchivesBios />} />
          <Route path="/archives/stories" element={<ArchivesStories />} />
          <Route path="/archives/documents" element={<ArchivesDocuments />} />
        </Route>

        {/* FRN Programs Portal - standalone layout */}
        <Route element={<FRNLayout />}>
          <Route path="/frn" element={<FRNDashboard />} />
          <Route path="/frn/participants" element={<FRNParticipants />} />
          <Route path="/frn/programs" element={<FRNPrograms />} />
          <Route path="/frn/participants/:id" element={<FRNParticipantDetail />} />
          <Route path="/frn/intake" element={<FRNIntake />} />
          <Route path="/frn/assessments" element={<FRNAssessments />} />
          <Route path="/frn/sessions" element={<FRNSessions />} />
        </Route>

        {/* PHAC Programs Portal - standalone layout */}
        <Route element={<PHACLayout />}>
          <Route path="/phac" element={<PHACDashboard />} />
          <Route path="/phac/programs" element={<PHACPrograms />} />
          <Route path="/phac/sessions" element={<PHACSessions />} />
          <Route path="/phac/participants" element={<PHACParticipants />} />
          <Route path="/phac/participants/:id" element={<PHACFamilyDetail />} />
        </Route>

        {/* Resource Worker Portal - simplified Central Database view */}
        <Route element={<RWorkerLayout />}>
          <Route path="/rworker" element={<RWorkerDashboard />} />
          <Route path="/rworker/case-management" element={<RWorkerCaseManagement />} />
          <Route path="/rworker/clients/:id" element={<RWorkerClientProfile />} />
          <Route path="/rworker/client-visit" element={<RWorkerClientVisit />} />
          <Route path="/rworker/resources" element={<ReceptionResourceFinder />} />
        </Route>

        {/* Resource Centre Portal - standalone layout */}
        <Route element={<RCLayout />}>
          <Route path="/rc" element={<RCDashboard />} />
          <Route path="/rc/clients" element={<RCClients />} />
          <Route path="/rc/clients/:id" element={<RCClientDetail />} />
          <Route path="/rc/intake" element={<RCIntake />} />
          <Route path="/rc/referrals" element={<RCReferrals />} />
          <Route path="/rc/case-management" element={<RCIntensiveCaseManagement />} />
        </Route>

        {/* EmpowerU Portal - standalone layout */}
        <Route element={<EmpowerULayout />}>
          <Route path="/empoweru" element={<EmpowerUDashboard />} />
          <Route path="/empoweru/cohorts" element={<EmpowerUCohorts />} />
          <Route path="/empoweru/cohorts/:id" element={<EmpowerUCohortDetail />} />
          <Route path="/empoweru/participants" element={<EmpowerUParticipants />} />
          <Route path="/empoweru/waitlist" element={<EmpowerUWaitlist />} />
          <Route path="/empoweru/participants/:id" element={<EmpowerUParticipantDetail />} />
          <Route path="/empoweru/account-setup" element={<EmpowerUAccountSetup />} />
          <Route path="/empoweru/documents" element={<EmpowerUDocuments />} />
          <Route path="/empoweru/funder-reports" element={<EmpowerUFunderReports />} />
        </Route>

        {/* Digital Literacy Portal - standalone layout */}
        <Route element={<DigiLitLayout />}>
          <Route path="/digilit" element={<DigiLitDashboard />} />
          <Route path="/digilit/participants" element={<DigiLitParticipants />} />
          <Route path="/digilit/sessions" element={<DigiLitSessions />} />
          <Route path="/digilit/evaluations" element={<DigiLitEvaluations />} />
        </Route>

        {/* Childminding Portal - standalone layout */}
        <Route element={<ChildmindingLayout />}>
          <Route path="/childminding" element={<ChildmindingDashboard />} />
          <Route path="/childminding/records" element={<ChildmindingRecords />} />
          <Route path="/childminding/schedule" element={<ChildmindingSchedule />} />
          <Route path="/childminding/intake" element={<ChildmindingIntake />} />
        </Route>

        {/* Community Programs Portal - standalone layout */}
        <Route element={<CommunityLayout />}>
          <Route path="/community" element={<CommunityDashboard />} />
          <Route path="/community/programs" element={<CommunityPrograms />} />
          <Route path="/community/programs/:id" element={<CommunityProgramDetail />} />
          <Route path="/community/participants" element={<CommunityParticipants />} />
          <Route path="/community/sessions" element={<CommunitySessions />} />
          <Route path="/community/evaluations" element={<CommunityEvaluations />} />
        </Route>

        {/* Winter Wonderland Festival Portal - standalone layout */}
        <Route element={<WinterWonderlandLayout />}>
          <Route path="/winter-wonderland" element={<WinterWonderlandDashboard />} />
          <Route path="/winter-wonderland/components" element={<WinterWonderlandComponents />} />
          <Route path="/winter-wonderland/schedule" element={<WinterWonderlandSchedule />} />
          <Route path="/winter-wonderland/fundraiser" element={<WinterWonderlandFundraiser />} />
          <Route path="/winter-wonderland/kids-gift-shop" element={<WinterWonderlandKidsGiftShop />} />
          <Route path="/winter-wonderland/santas-village" element={<WinterWonderlandSantasVillage />} />
          <Route path="/winter-wonderland/sleigh-bells" element={<WinterWonderlandSleighBells />} />
          <Route path="/winter-wonderland/community-lunch" element={<WinterWonderlandCommunityLunch />} />
          <Route path="/winter-wonderland/donation-drive" element={<WinterWonderlandDonationDrive />} />
        </Route>

        {/* Kids Gift Shop registered children — opens in its own window, no portal chrome */}
        <Route path="/winter-wonderland/kids-gift-shop/children" element={<GiftShopChildrenWindow />} />

        {/* Kids Gift Shop sign-in — opens in its own window, no portal chrome */}
        <Route path="/winter-wonderland/kids-gift-shop/sign-in" element={<GiftShopSignInWindow />} />

        {/* LMS (Learning Management System) - standalone layout */}
        <Route element={<LMSLayout />}>
          <Route path="/lms" element={<LMSDashboard />} />
          <Route path="/lms/modules" element={<ModuleLibrary />} />
          <Route path="/lms/modules/new" element={<ModuleAuthoring />} />
          <Route path="/lms/modules/:moduleId/edit" element={<ModuleAuthoring />} />
          <Route path="/lms/programs" element={<LMSPrograms />} />
        </Route>

        {/* Reception Portal - standalone layout */}
        <Route element={<ReceptionLayout />}>
          <Route path="/reception" element={<ReceptionDashboard />} />
          <Route path="/reception/appointments" element={<ReceptionAppointments />} />
          <Route path="/reception/dropins" element={<ReceptionDropIns />} />
          <Route path="/reception/client-visit" element={<ReceptionClientVisit />} />
          <Route path="/reception/staff" element={<ReceptionStaffDirectory />} />
          <Route path="/reception/registration" element={<ReceptionProgramRegistration />} />
          <Route path="/reception/resources" element={<ReceptionResourceFinder />} />
          <Route path="/reception/urgent" element={<ReceptionUrgentAlerts />} />
          <Route path="/reception/customer-kiosk" element={<ReceptionCustomerKiosk />} />
        </Route>

        {/* Central Registration Portal - standalone layout */}
        <Route element={<CentralRegLayout />}>
          <Route path="/central-registration" element={<CentralRegDashboard />} />
          <Route path="/central-registration/programs" element={<CentralRegPrograms />} />
          <Route path="/central-registration/registrations" element={<CentralRegRegistrations />} />
          <Route path="/central-registration/calendar" element={<CentralRegCalendar />} />
          <Route path="/central-registration/waitlists" element={<CentralRegWaitlists />} />
          <Route path="/central-registration/requests" element={<CentralRegSelfRegRequests />} />
          <Route path="/central-registration/tablets" element={<CentralRegTablets />} />
          <Route path="/central-registration/check-in" element={<RoomCheckIn />} />
          <Route path="/central-registration/volunteers" element={<CentralRegVolunteers />} />
        </Route>

        {/* Website Studio - manage the separate public website */}
        <Route element={<WebsiteManagerLayout />}>
          <Route path="/website" element={<WebsiteHome />} />
          <Route path="/website/events" element={<WebsiteEvents />} />
          <Route path="/website/programs" element={<WebsitePrograms />} />
          <Route path="/website/registrations" element={<WebsiteRegistrations />} />
          <Route path="/website/volunteers" element={<WebsiteVolunteers />} />
          <Route path="/website/library" element={<WebsiteLibrary />} />
          <Route path="/website/pages" element={<WebsitePages />} />
          <Route path="/website/news" element={<WebsiteNews />} />
          <Route path="/website/seo" element={<WebsiteSeo />} />
          <Route path="/website/ads" element={<WebsiteAds />} />
          <Route path="/website/presence" element={<WebsitePresence />} />
          <Route path="/website/settings" element={<WebsiteSettings />} />
          <Route path="/website/feed" element={<WebsiteFeed />} />
        </Route>

        {/* Candora File Manager - standalone layout */}
        <Route element={<FileManagerLayout />}>
          <Route path="/filemanager" element={<FileManagerHome />} />
          <Route path="/filemanager/files" element={<FileBrowser />} />
          <Route path="/filemanager/upload" element={<FileUploadPage />} />
          <Route path="/filemanager/view" element={<FileViewer />} />
          <Route path="/filemanager/editor" element={<FileEditor />} />
          <Route path="/filemanager/bulk" element={<BulkUpload />} />
          <Route path="/filemanager/notes" element={<Notes />} />
          <Route path="/filemanager/workspace" element={<Workspace />} />
          <Route path="/filemanager/collections" element={<Collections />} />
          <Route path="/filemanager/collections/:id" element={<CollectionDetail />} />
          <Route path="/filemanager/search" element={<SearchPage />} />
        </Route>

        {/* Donor Management - standalone layout */}
        <Route element={<DonorsLayout />}>
          <Route path="/donors" element={<DonorsDashboard />} />
          <Route path="/donors/overview" element={<DonorsOverview />} />
          <Route path="/donors/actions" element={<DonorActionCentre />} />
          <Route path="/donors/list" element={<DonorsList />} />
          <Route path="/donors/groups" element={<DonorGroups />} />
          <Route path="/donors/groups/:groupId" element={<DonorGroupDetail />} />
          <Route path="/donors/admin" element={<DonorAdministration />} />
          <Route path="/donors/donations" element={<DonationsPage />} />
          <Route path="/donors/campaigns" element={<DonationCampaignsPage />} />
          <Route path="/donors/campaigns/:id" element={<CampaignDetail />} />
          <Route path="/donors/donation-products" element={<DonationProducts />} />
          <Route path="/donors/reports" element={<DonorReports />} />
          <Route path="/donors/:id" element={<DonorDetail />} />
        </Route>

        {/* Finance Portal - standalone layout */}
        <Route element={<FinanceLayout />}>
          <Route path="/finance" element={<FinanceDashboard />} />
          <Route path="/finance/payroll" element={<FinancePayroll />} />
          <Route path="/finance/pathways" element={<FinancePathways />} />
          <Route path="/finance/reimbursements" element={<FinanceReimbursements />} />
          <Route path="/finance/mastercard" element={<FinanceMasterCard />} />
          <Route path="/finance/cash-flow" element={<FinanceCashFlow />} />
          <Route path="/finance/external-accounts" element={<FinanceExternalAccounts />} />
          <Route path="/finance/budgets" element={<FinanceBudgets />} />
          <Route path="/finance/food" element={<FinanceFoodServices />} />
          <Route path="/finance/donations" element={<FinanceDonations />} />
          <Route path="/finance/e-signatures" element={<FinanceESignatures />} />
          <Route path="/finance/invoice-generator" element={<FinanceInvoiceGenerator />} />
        </Route>

        {/* Dev Tasks - standalone page */}
        <Route path="/dev-tasks" element={<DevTasks />} />
        <Route path="/how-to-admin" element={<HowToAdmin />} />

        {/* External Pathways intake portal, mounted in-app so training tours
            can walk the client-facing form while Test Mode is active */}
        <Route path="/pathways/intake-portal" element={<PathwaysPublicIntake />} />

        {/* External catering portal, mounted in-app so training tours can walk
            the client-facing booking flow while Test Mode is active */}
        <Route element={<PublicLayout />}>
          <Route path="/food/catering-portal" element={<CateringHome />} />
          <Route path="/food/catering-portal/menu" element={<CateringMenuPage />} />
          <Route path="/food/catering-portal/spaces" element={<OurSpaces />} />
          <Route path="/food/catering-portal/book" element={<BookingWizard />} />
        </Route>

        {/* Pathways CM - standalone layout */}
        <Route element={<PathwaysLayout />}>
          <Route path="/pathways" element={<Navigate to="/pathways/dashboard" replace />} />
          <Route path="/pathways/home" element={<PathwaysHome />} />
          <Route path="/pathways/intake" element={<PathwaysIntake />} />
          <Route path="/pathways/dashboard" element={<PathwaysWorkerDashboard />} />
          <Route path="/pathways/master" element={<PathwaysMasterList />} />
          <Route path="/pathways/client/:id" element={<PathwaysClientProfile />} />
          <Route path="/pathways/reports" element={<PathwaysReports />} />
          <Route path="/pathways/supervisor" element={<PathwaysSupervisor />} />
          <Route path="/pathways/resources" element={<PathwaysResources />} />
          <Route path="/pathways/compass" element={<PathwaysCompass />} />
          <Route path="/pathways/billing" element={<PathwaysBilling />} />
          <Route path="/pathways/childminding" element={<PathwaysChildminding />} />
          <Route path="/pathways/employers" element={<PathwaysEmployers />} />
          <Route path="/pathways/job-board" element={<PathwaysJobBoard />} />
          <Route path="/pathways/training" element={<PathwaysInternalTraining />} />
          <Route path="/pathways/workshops" element={<PathwaysWorkshops />} />
          <Route path="/pathways/assessment/:id" element={<PathwaysAssessment />} />
        </Route>
        </Route>
      </Route>

      <Route path="*" element={<PageNotFound />} />
    </Routes>
  );
};

function App() {
  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <TabProvider>
            <AuthenticatedApp />
          </TabProvider>
        </Router>
        <Toaster />
        <SonnerToaster position="bottom-right" richColors closeButton />
      </QueryClientProvider>
    </AuthProvider>
  )
}

export default App