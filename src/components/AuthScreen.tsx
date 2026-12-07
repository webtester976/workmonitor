// import React, {
//   useState,
// } from 'react';

// import {
//   AppUser,
// } from '../types';

// import {
//   getStoredUsers,
//   saveStoredUsers,
//   setActiveSessionUser,
// } from '../lib/userStore';

// import {
//   apiFetch,
// } from '../lib/api';

// import {
//   ShieldCheck,
//   User,
//   Eye,
//   EyeOff,
//   KeyRound,
//   AlertCircle,
//   ArrowRight,
//   RefreshCw,
//   Sparkles,
//   FolderPlus,
//   RotateCcw,
//   Clock,
// } from 'lucide-react';


// /* ==========================================================================
//    TYPES
// ========================================================================== */

// interface AuthScreenProps {
//   onLoginSuccess:
//     (user: AppUser) => void;

//   onAdminConfirmationDispatched?:
//     (code: string) => void;

//   allUsers?: AppUser[];
// }


// type AuthMode =
//   | 'admin_login'
//   | 'employee_login'
//   | 'employee_signup'
//   | 'reset_password'
//   | 'change_password';


// /* ==========================================================================
//    BACKEND URL
// ========================================================================== */

// const getBackendUrl =
//   (): string => {

//     const configured =
//       import.meta.env
//         .VITE_BACKEND_URL
//         ?.trim();


//     if (configured) {
//       return configured
//         .replace(
//           /\/$/,
//           ''
//         );
//     }

//      // SAFETY: in `npm run dev` never fall back to the LIVE worker.
//     if (import.meta.env.DEV) {
//     return 'http://localhost:3001';
//     }

//     return 'https://workmonitor.webtester976.workers.dev';
//   };


// /* ==========================================================================
//    AUTH SCREEN
// ========================================================================== */

// export const AuthScreen:
// React.FC<AuthScreenProps> = ({
//   onLoginSuccess,
// }) => {

//   /* ========================================================================
//      MODE
//   ======================================================================== */

//   const [
//     mode,
//     setMode,
//   ] =
//     useState<AuthMode>(
//       'employee_login'
//     );


//   /* ========================================================================
//      FORM STATE
//   ======================================================================== */

//   const [
//     email,
//     setEmail,
//   ] =
//     useState('');


//   const [
//     firstName,
//     setFirstName,
//   ] =
//     useState('');


//   const [
//     lastName,
//     setLastName,
//   ] =
//     useState('');


//   const [
//     password,
//     setPassword,
//   ] =
//     useState('');


//   const [
//     confirmPassword,
//     setConfirmPassword,
//   ] =
//     useState('');


//   const [
//     oldPassword,
//     setOldPassword,
//   ] =
//     useState('');


//   const [
//     newPassword,
//     setNewPassword,
//   ] =
//     useState('');


//   const [
//     adminPassword,
//     setAdminPassword,
//   ] =
//     useState('');


//   const [
//     showPassword,
//     setShowPassword,
//   ] =
//     useState(false);


//   const [
//     errorMsg,
//     setErrorMsg,
//   ] =
//     useState('');


//   const [
//     statusNotice,
//     setStatusNotice,
//   ] =
//     useState('');


//   const [
//     isSubmitting,
//     setIsSubmitting,
//   ] =
//     useState(false);


//   const [
//     signupWaiting,
//     setSignupWaiting,
//   ] =
//     useState(false);


//   /* ========================================================================
//      SWITCH MODE
//   ======================================================================== */

//   const handleSwitchMode =
//     (
//       newMode: AuthMode
//     ) => {

//       setMode(
//         newMode
//       );

//       setErrorMsg(
//         ''
//       );

//       setStatusNotice(
//         ''
//       );

//       setPassword(
//         ''
//       );

//       setConfirmPassword(
//         ''
//       );

//       setOldPassword(
//         ''
//       );

//       setNewPassword(
//         ''
//       );

//       setAdminPassword(
//         ''
//       );

//       setShowPassword(
//         false
//       );


//       if (
//         newMode !==
//         'employee_signup'
//       ) {
//         setSignupWaiting(
//           false
//         );
//       }
//     };


//   /* ========================================================================
//      ADMIN LOGIN
//      Secure central D1 login.
//      Real admin password is NEVER stored in frontend/localStorage.
//   ======================================================================== */

//   const handleAdminLogin =
//     async (
//       e?: React.FormEvent
//     ) => {

//       if (e) {
//         e.preventDefault();
//       }


//       setErrorMsg(
//         ''
//       );

//       setStatusNotice(
//         ''
//       );


//       const targetEmail =
//         email
//           .trim()
//           .toLowerCase();


//       if (
//         !targetEmail
//       ) {

//         setErrorMsg(
//           'Please enter your admin email address.'
//         );

//         return;
//       }


//       if (
//         !adminPassword
//       ) {

//         setErrorMsg(
//           'Please enter your admin password.'
//         );

//         return;
//       }


//       setIsSubmitting(
//         true
//       );

//       setStatusNotice(
//         'Authenticating administrator...'
//       );


//       try {

//         const response =
//           await apiFetch(
//             '/api/login-admin',
//             {
//               method:
//                 'POST',

//               headers: {
//                 'Content-Type':
//                   'application/json',
//               },

//               body:
//                 JSON.stringify({
//                   email:
//                     targetEmail,

//                   password:
//                     adminPassword,
//                 }),
//             }
//           );


//         let data:
//           any =
//           null;


//         try {

//           data =
//             await response
//               .json();

//         } catch {

//           data =
//             null;
//         }


//         if (
//           !response.ok ||
//           !data?.success ||
//           !data?.admin
//         ) {

//           throw new Error(
//             data?.error ||
//             (
//               response.status ===
//               401

//                 ? 'Incorrect admin email or password.'

//                 : `Admin login failed (${response.status}).`
//             )
//           );
//         }


//         const centralAdmin =
//           data.admin;


//         const admin:
//           AppUser = {

//           id:
//             centralAdmin.id,

//           name:
//             centralAdmin.name,

//           email:
//             String(
//               centralAdmin.email ||
//               targetEmail
//             )
//               .trim()
//               .toLowerCase(),

//           /*
//            * IMPORTANT:
//            * Never store the real admin
//            * password in localStorage.
//            */
//           password:
//             '',

//           role:
//             'admin',

//           approved:
//             true,

//           createdAt:
//             centralAdmin.createdAt ||
//             new Date()
//               .toISOString(),

//           lastActive:
//             centralAdmin.lastActive ||
//             new Date()
//               .toISOString(),
//         };


//         /*
//          * Remove any old cached admin
//          * profile and store only the
//          * safe admin profile.
//          */
//         const localUsers =
//           getStoredUsers();


//         const withoutOldAdmins =
//           localUsers.filter(
//             (user) =>
//               user.role !==
//               'admin'
//           );


//         saveStoredUsers([
//           admin,
//           ...withoutOldAdmins,
//         ]);


//         // ====================================================
//         // SAVE ADMIN SESSION
//         // ====================================================

//         if (
//           !data?.token ||
//           !data?.expiresAt
//         ) {
//           throw new Error(
//             'Admin session token was not returned by the server.'
//           );
//         }


//         localStorage.setItem(
//           'workmonitor_admin_token',
//           String(data.token)
//         );


//         localStorage.setItem(
//           'workmonitor_admin_token_expires_at',
//           String(data.expiresAt)
//         );


//         localStorage.setItem(
//           'workmonitor_admin_user',
//           JSON.stringify(admin)
//         );

//         // Cache the complete admin bootstrap so the dashboard does not poll
//         // employees, pending approvals, or capture settings on a timer.
//         if (data?.bootstrap) {
//           localStorage.setItem(
//             'workmonitor_admin_bootstrap',
//             JSON.stringify(data.bootstrap)
//           );
//         }


//         setActiveSessionUser(
//           admin
//         );


//         /*
//          * Clear entered admin password
//          * immediately after successful
//          * authentication.
//          */
//         setAdminPassword(
//           ''
//         );


//         setStatusNotice(
//           ''
//         );


//         onLoginSuccess(
//           admin
//         );

//       } catch (
//         err: any
//       ) {

//         console.error(
//           'Central admin login error:',
//           err
//         );


//         setStatusNotice(
//           ''
//         );


//         setErrorMsg(
//           String(
//             err?.message ||
//             'Unable to log in as administrator.'
//           )
//         );

//       } finally {

//         setIsSubmitting(
//           false
//         );
//       }
//     };


//   /* ========================================================================
//      EMPLOYEE LOGIN
//   ======================================================================== */

//   const handleEmployeeLogin =
//     async (
//       e?: React.FormEvent
//     ) => {

//       if (e) {
//         e.preventDefault();
//       }


//       setErrorMsg(
//         ''
//       );

//       setStatusNotice(
//         ''
//       );


//       const targetEmail =
//         email
//           .trim()
//           .toLowerCase();


//       if (
//         !targetEmail
//       ) {

//         setErrorMsg(
//           'Please enter your employee email address.'
//         );

//         return;
//       }


//       if (
//         !password
//       ) {

//         setErrorMsg(
//           'Password is required. Please enter your password to log in.'
//         );

//         return;
//       }


//       setIsSubmitting(
//         true
//       );


//       setStatusNotice(
//         'Authenticating with the central server...'
//       );


//       try {

//         const backendUrl =
//           getBackendUrl();


//         const response =
//           await fetch(
//             `${backendUrl}/api/login-employee`,
//             {
//               method:
//                 'POST',

//               headers: {
//                 'Content-Type':
//                   'application/json',
//               },

//               body:
//                 JSON.stringify({
//                   email:
//                     targetEmail,

//                   password,
//                 }),
//             }
//           );


//         let data:
//           any =
//           null;


//         try {

//           data =
//             await response
//               .json();

//         } catch {

//           data =
//             null;
//         }


//         if (
//           !response.ok ||
//           !data?.success ||
//           !data?.employee
//         ) {

//           throw new Error(
//             data?.error ||
//             (
//               response.status ===
//               401

//                 ? 'Invalid email or password.'

//                 : `Central login failed (${response.status}).`
//             )
//           );
//         }


//         const centralEmployee =
//           data.employee;

//         // Cache capture policy returned by login. The employee dashboard
//         // reads this locally instead of polling /api/capture-settings.
//         if (data?.bootstrap?.captureSettings) {
//           localStorage.setItem(
//             'workmonitor_employee_capture_settings',
//             JSON.stringify(data.bootstrap.captureSettings)
//           );
//         }


//         const employee:
//           AppUser = {

//           id:
//             centralEmployee.id,

//           name:
//             centralEmployee.name,

//           email:
//             String(
//               centralEmployee.email ||
//               targetEmail
//             )
//               .trim()
//               .toLowerCase(),

//           password:
//             centralEmployee.password ||
//             password,

//           role:
//             'employee',

//           approved:
//             true,

//           createdAt:
//             centralEmployee.createdAt ||
//             new Date()
//               .toISOString(),

//           lastActive:
//             new Date()
//               .toISOString(),
//         };


//         const localUsers =
//           getStoredUsers();


//         const withoutOldCopy =
//           localUsers.filter(
//             (user) =>
//               user.id !==
//                 employee.id &&
//               user.email
//                 .toLowerCase() !==
//                 employee.email
//                   .toLowerCase()
//           );


//         saveStoredUsers([
//           ...withoutOldCopy,
//           employee,
//         ]);


//         setActiveSessionUser(
//           employee
//         );


//         setStatusNotice(
//           `✅ Welcome back, ${employee.name}!`
//         );


//         onLoginSuccess(
//           employee
//         );

//       } catch (
//         err: any
//       ) {

//         console.error(
//           'Central employee login error:',
//           err
//         );


//         const message =
//           String(
//             err?.message ||
//             ''
//           );


//         if (
//           message.includes(
//             'Failed to fetch'
//           ) ||
//           message.includes(
//             'NetworkError'
//           )
//         ) {

//           setErrorMsg(
//             'Cannot reach the central login server. Please check your internet connection and try again.'
//           );

//         } else {

//           setErrorMsg(
//             message ||
//             'Unable to log in. Please verify your email and password.'
//           );
//         }

//       } finally {

//         setIsSubmitting(
//           false
//         );
//       }
//     };


//   /* ========================================================================
//      EMPLOYEE SIGNUP
//   ======================================================================== */

//   const handleDirectEmployeeSignup =
//     async (
//       e: React.FormEvent
//     ) => {

//       e.preventDefault();


//       setErrorMsg(
//         ''
//       );

//       setStatusNotice(
//         ''
//       );


//       const trimmedFirstName =
//         firstName.trim();


//       const trimmedLastName =
//         lastName.trim();


//       const trimmedName =
//         `${trimmedFirstName} ${trimmedLastName}`
//           .trim();


//       const normalizedEmail =
//         email
//           .trim()
//           .toLowerCase();


//       if (
//         !trimmedFirstName ||
//         !trimmedLastName ||
//         !normalizedEmail
//       ) {

//         setErrorMsg(
//           'Please enter your first name, last name and email address.'
//         );

//         return;
//       }


//       if (
//         !password
//       ) {

//         setErrorMsg(
//           'Please create a password for your account.'
//         );

//         return;
//       }


//       if (
//         password.length <
//         4
//       ) {

//         setErrorMsg(
//           'Password must be at least 4 characters long.'
//         );

//         return;
//       }


//       if (
//         password !==
//         confirmPassword
//       ) {

//         setErrorMsg(
//           'Passwords do not match. Please verify your password confirmation.'
//         );

//         return;
//       }


//       setIsSubmitting(
//         true
//       );


//       setStatusNotice(
//         'Sending your signup request to the administrator...'
//       );


//       try {

//         const backendUrl =
//           getBackendUrl();


//         const proposedId =
//           `pending-${Date.now()}`;


//         const response =
//           await fetch(
//             `${backendUrl}/api/request-signup`,
//             {
//               method:
//                 'POST',

//               headers: {
//                 'Content-Type':
//                   'application/json',
//               },

//               body:
//                 JSON.stringify({
//                   id:
//                     proposedId,

//                   firstName:
//                     trimmedFirstName,

//                   lastName:
//                     trimmedLastName,

//                   name:
//                     trimmedName,

//                   email:
//                     normalizedEmail,

//                   password,
//                 }),
//             }
//           );


//         let data:
//           any =
//           null;


//         try {

//           data =
//             await response
//               .json();

//         } catch {

//           data =
//             null;
//         }


//         if (
//           !response.ok ||
//           !data?.success
//         ) {

//           if (
//             data?.pending
//           ) {

//             setSignupWaiting(
//               true
//             );

//             setStatusNotice(
//               ''
//             );

//             return;
//           }


//           throw new Error(
//             data?.error ||
//             `Signup request failed (${response.status}).`
//           );
//         }


//         setSignupWaiting(
//           true
//         );


//         setStatusNotice(
//           ''
//         );


//         setPassword(
//           ''
//         );


//         setConfirmPassword(
//           ''
//         );

//       } catch (
//         err: any
//       ) {

//         console.error(
//           'Central signup request error:',
//           err
//         );


//         const message =
//           String(
//             err?.message ||
//             ''
//           );


//         if (
//           message.includes(
//             'Failed to fetch'
//           ) ||
//           message.includes(
//             'NetworkError'
//           )
//         ) {

//           setErrorMsg(
//             'Cannot reach the central signup server. Please check your internet connection and try again.'
//           );

//         } else {

//           setErrorMsg(
//             message ||
//             'Failed to send signup request.'
//           );
//         }

//       } finally {

//         setIsSubmitting(
//           false
//         );
//       }
//     };


//   /* ========================================================================
//      PASSWORD RESET
//   ======================================================================== */

//   const handleResetPassword =
//     async (
//       e: React.FormEvent
//     ) => {

//       e.preventDefault();


//       setErrorMsg(
//         ''
//       );


//       setStatusNotice(
//         'Please contact the administrator to reset your account password.'
//       );
//     };


//   /* ========================================================================
//      CHANGE EMPLOYEE PASSWORD

//      NOTE:
//      Admin passwords are intentionally not handled here.
//      Admin credentials are stored securely in the D1 admins table.
//   ======================================================================== */

//   const handleChangePassword =
//     async (
//       e: React.FormEvent
//     ) => {

//       e.preventDefault();


//       setErrorMsg(
//         ''
//       );

//       setStatusNotice(
//         ''
//       );


//       const targetEmail =
//         email
//           .trim()
//           .toLowerCase();


//       if (
//         !targetEmail
//       ) {

//         setErrorMsg(
//           'Please enter your account email address.'
//         );

//         return;
//       }


//       if (
//         !oldPassword
//       ) {

//         setErrorMsg(
//           'Please enter your current password.'
//         );

//         return;
//       }


//       if (
//         !newPassword ||
//         newPassword.length <
//           4
//       ) {

//         setErrorMsg(
//           'New password must be at least 4 characters long.'
//         );

//         return;
//       }


//       if (
//         newPassword !==
//         confirmPassword
//       ) {

//         setErrorMsg(
//           'New password and confirmation do not match.'
//         );

//         return;
//       }


//       const users =
//         getStoredUsers();


//       const targetUser =
//         users.find(
//           (user) =>
//             user.email
//               .toLowerCase() ===
//             targetEmail
//         );


//       if (
//         !targetUser
//       ) {

//         setErrorMsg(
//           'No account found with this email address on this workstation.'
//         );

//         return;
//       }


//       /*
//        * Admin credentials must never
//        * be checked against localStorage.
//        */
//       if (
//         targetUser.role ===
//         'admin'
//       ) {

//         setErrorMsg(
//           'Admin passwords are managed securely in the central admin database and cannot be changed from this local form.'
//         );

//         return;
//       }


//       const currentPassword =
//         targetUser.password ||
//         '';


//       if (
//         oldPassword !==
//         currentPassword
//       ) {

//         setErrorMsg(
//           'Old password is incorrect. Please verify your current password.'
//         );

//         return;
//       }


//       setIsSubmitting(
//         true
//       );


//       try {

//         targetUser.password =
//           newPassword;


//         targetUser.lastActive =
//           new Date()
//             .toISOString();


//         saveStoredUsers(
//           users
//         );


//         setStatusNotice(
//           '✅ Password changed successfully on this workstation.'
//         );


//         setPassword(
//           newPassword
//         );

//       } catch (
//         err: any
//       ) {

//         setErrorMsg(
//           `Failed to update password: ${err.message}`
//         );

//       } finally {

//         setIsSubmitting(
//           false
//         );
//       }
//     };


//   /* ========================================================================
//      UI
//   ======================================================================== */

//   return (

//     <div className="
//       w-full
//       max-w-lg
//       mx-auto
//       py-8
//       px-4
//     ">

//       <div className="
//         bg-white
//         dark:bg-slate-900
//         border
//         border-slate-200
//         dark:border-slate-800
//         rounded-3xl
//         p-6
//         sm:p-8
//         shadow-xl
//         space-y-6
//       ">


//         {/* ===============================================================
//             HEADER
//         ================================================================ */}

//         <div className="
//           text-center
//           space-y-2
//         ">

//           <div className="
//             inline-flex
//             items-center
//             justify-center
//             w-12
//             h-12
//             rounded-2xl
//             bg-indigo-600
//             text-white
//             shadow-lg
//             font-black
//             text-xl
//             mb-1
//           ">
//             WM
//           </div>


//           <h1 className="
//             text-2xl
//             font-black
//             tracking-tight
//             text-slate-900
//             dark:text-white
//           ">
//             Employee WorkStation
//           </h1>


//           <p className="
//             text-xs
//             text-slate-500
//             max-w-sm
//             mx-auto
//           ">
//             Central employee time tracking,
//             screenshot monitoring and secure
//             administrator access.
//           </p>

//         </div>


//         {/* ===============================================================
//             MODE SWITCHER
//         ================================================================ */}

//         <div className="
//           grid
//           grid-cols-3
//           gap-1.5
//           bg-slate-100
//           dark:bg-slate-800/80
//           p-1
//           rounded-xl
//         ">

//           <button
//             type="button"
//             onClick={() =>
//               handleSwitchMode(
//                 'employee_login'
//               )
//             }
//             className={`
//               py-2
//               text-xs
//               font-bold
//               rounded-lg
//               transition
//               cursor-pointer

//               ${
//                 mode ===
//                 'employee_login'

//                   ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-sm'

//                   : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
//               }
//             `}
//           >
//             Staff Login
//           </button>


//           <button
//             type="button"
//             onClick={() =>
//               handleSwitchMode(
//                 'employee_signup'
//               )
//             }
//             className={`
//               py-2
//               text-xs
//               font-bold
//               rounded-lg
//               transition
//               cursor-pointer

//               ${
//                 mode ===
//                 'employee_signup'

//                   ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-sm'

//                   : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
//               }
//             `}
//           >
//             New Staff Sign-Up
//           </button>


//           <button
//             type="button"
//             onClick={() =>
//               handleSwitchMode(
//                 'admin_login'
//               )
//             }
//             className={`
//               py-2
//               text-xs
//               font-bold
//               rounded-lg
//               transition
//               cursor-pointer

//               ${
//                 mode ===
//                 'admin_login'

//                   ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-sm'

//                   : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
//               }
//             `}
//           >
//             Admin Portal
//           </button>

//         </div>


//         {/* ===============================================================
//             ERROR
//         ================================================================ */}

//         {errorMsg && (

//           <div className="
//             p-3
//             bg-rose-50
//             dark:bg-rose-950/60
//             border
//             border-rose-200
//             dark:border-rose-900
//             text-rose-800
//             dark:text-rose-300
//             text-xs
//             rounded-xl
//             flex
//             items-start
//             gap-2
//           ">

//             <AlertCircle className="
//               w-4
//               h-4
//               shrink-0
//               mt-0.5
//             " />

//             <span>
//               {errorMsg}
//             </span>

//           </div>

//         )}


//         {/* ===============================================================
//             STATUS
//         ================================================================ */}

//         {statusNotice && (

//           <div className="
//             p-3
//             bg-indigo-50
//             dark:bg-indigo-950/60
//             border
//             border-indigo-200
//             dark:border-indigo-800
//             text-indigo-800
//             dark:text-indigo-300
//             text-xs
//             rounded-xl
//             flex
//             items-center
//             gap-2
//           ">

//             {isSubmitting ? (

//               <RefreshCw className="
//                 w-4
//                 h-4
//                 shrink-0
//                 animate-spin
//                 text-indigo-600
//               " />

//             ) : (

//               <ShieldCheck className="
//                 w-4
//                 h-4
//                 shrink-0
//                 text-indigo-600
//               " />

//             )}


//             <span>
//               {statusNotice}
//             </span>

//           </div>

//         )}


//         {/* ===============================================================
//             STAFF LOGIN
//         ================================================================ */}

//         {mode ===
//           'employee_login' && (

//           <form
//             onSubmit={
//               handleEmployeeLogin
//             }
//             className="
//               space-y-4
//             "
//           >

//             <div className="
//               space-y-1.5
//             ">

//               <label className="
//                 text-xs
//                 font-bold
//                 text-slate-700
//                 dark:text-slate-300
//               ">
//                 Staff Email Address
//               </label>


//               <div className="
//                 relative
//               ">

//                 <input
//                   id="employee-login-email"
//                   type="email"
//                   value={email}
//                   onChange={(e) =>
//                     setEmail(
//                       e.target.value
//                     )
//                   }
//                   placeholder="e.g. david.miller@company.com"
//                   required
//                   className="
//                     w-full
//                     text-sm
//                     border
//                     border-slate-300
//                     dark:border-slate-700
//                     bg-slate-50
//                     dark:bg-slate-800
//                     rounded-xl
//                     px-3.5
//                     py-2.5
//                     text-slate-900
//                     dark:text-white
//                     focus:outline-none
//                     focus:ring-2
//                     focus:ring-indigo-500
//                   "
//                 />


//                 <User className="
//                   w-4
//                   h-4
//                   text-slate-400
//                   absolute
//                   right-3.5
//                   top-3.5
//                 " />

//               </div>

//             </div>


//             <div className="
//               space-y-1.5
//             ">

//               <div className="
//                 flex
//                 items-center
//                 justify-between
//               ">

//                 <label className="
//                   text-xs
//                   font-bold
//                   text-slate-700
//                   dark:text-slate-300
//                 ">
//                   Password
//                 </label>


//                 <span className="
//                   text-[11px]
//                   text-slate-400
//                 ">
//                   Required for access
//                 </span>

//               </div>


//               <div className="
//                 relative
//               ">

//                 <input
//                   id="employee-login-password"
//                   type={
//                     showPassword
//                       ? 'text'
//                       : 'password'
//                   }
//                   value={password}
//                   onChange={(e) =>
//                     setPassword(
//                       e.target.value
//                     )
//                   }
//                   placeholder="Enter your personal account password"
//                   required
//                   className="
//                     w-full
//                     text-sm
//                     border
//                     border-slate-300
//                     dark:border-slate-700
//                     bg-slate-50
//                     dark:bg-slate-800
//                     rounded-xl
//                     px-3.5
//                     py-2.5
//                     text-slate-900
//                     dark:text-white
//                     focus:outline-none
//                     focus:ring-2
//                     focus:ring-indigo-500
//                     pr-10
//                   "
//                 />


//                 <button
//                   type="button"
//                   onClick={() =>
//                     setShowPassword(
//                       !showPassword
//                     )
//                   }
//                   className="
//                     absolute
//                     right-3
//                     top-3
//                     text-slate-400
//                     hover:text-slate-600
//                     dark:hover:text-slate-200
//                     cursor-pointer
//                   "
//                   tabIndex={-1}
//                 >

//                   {showPassword

//                     ? (
//                       <EyeOff className="
//                         w-4
//                         h-4
//                       " />
//                     )

//                     : (
//                       <Eye className="
//                         w-4
//                         h-4
//                       " />
//                     )
//                   }

//                 </button>

//               </div>


//               <div className="
//                 flex
//                 items-center
//                 justify-between
//                 pt-1
//                 text-[11px]
//               ">

//                 <button
//                   type="button"
//                   onClick={() =>
//                     handleSwitchMode(
//                       'reset_password'
//                     )
//                   }
//                   className="
//                     text-indigo-600
//                     dark:text-indigo-400
//                     hover:underline
//                     font-medium
//                     cursor-pointer
//                   "
//                 >
//                   Forgot / Reset password?
//                 </button>


//                 <button
//                   type="button"
//                   onClick={() =>
//                     handleSwitchMode(
//                       'change_password'
//                     )
//                   }
//                   className="
//                     text-slate-500
//                     hover:text-slate-800
//                     dark:hover:text-slate-200
//                     font-medium
//                     cursor-pointer
//                   "
//                 >
//                   Change password
//                 </button>

//               </div>

//             </div>


//             <button
//               type="submit"
//               disabled={
//                 isSubmitting
//               }
//               className="
//                 w-full
//                 py-3
//                 bg-indigo-600
//                 hover:bg-indigo-500
//                 text-white
//                 text-xs
//                 font-bold
//                 rounded-xl
//                 transition
//                 shadow-md
//                 flex
//                 items-center
//                 justify-center
//                 gap-2
//                 cursor-pointer
//                 disabled:opacity-50
//               "
//             >

//               {isSubmitting ? (

//                 <>
//                   <RefreshCw className="
//                     w-4
//                     h-4
//                     animate-spin
//                   " />

//                   <span>
//                     Logging in...
//                   </span>
//                 </>

//               ) : (

//                 <>
//                   <span>
//                     Log In & Start Tracking
//                   </span>

//                   <ArrowRight className="
//                     w-4
//                     h-4
//                   " />
//                 </>

//               )}

//             </button>


//             <div className="
//               text-center
//               pt-2
//             ">

//               <button
//                 type="button"
//                 onClick={() =>
//                   handleSwitchMode(
//                     'employee_signup'
//                   )
//                 }
//                 className="
//                   text-xs
//                   text-indigo-600
//                   dark:text-indigo-400
//                   hover:underline
//                   cursor-pointer
//                 "
//               >
//                 New employee? Create your account →
//               </button>

//             </div>

//           </form>

//         )}


//         {/* ===============================================================
//             STAFF SIGNUP
//         ================================================================ */}

//         {mode ===
//           'employee_signup' && (

//           signupWaiting ? (

//             <div className="
//               space-y-4
//             ">

//               <div className="
//                 bg-amber-50
//                 dark:bg-amber-950/40
//                 border
//                 border-amber-200
//                 dark:border-amber-800
//                 p-5
//                 rounded-2xl
//                 text-center
//                 space-y-3
//               ">

//                 <Clock className="
//                   w-9
//                   h-9
//                   mx-auto
//                   text-amber-600
//                 " />


//                 <div>

//                   <h3 className="
//                     text-base
//                     font-bold
//                     text-amber-950
//                     dark:text-amber-200
//                   ">
//                     Waiting for Admin Approval
//                   </h3>


//                   <p className="
//                     text-xs
//                     text-amber-800
//                     dark:text-amber-300
//                     mt-2
//                     leading-relaxed
//                   ">
//                     Your signup request has been
//                     sent successfully. Your account
//                     is not active yet. After approval,
//                     you can log in using the same
//                     email and password.
//                   </p>

//                 </div>


//                 <div className="
//                   text-xs
//                   bg-white/70
//                   dark:bg-slate-900/60
//                   border
//                   border-amber-200
//                   dark:border-amber-800
//                   rounded-xl
//                   p-3
//                 ">

//                   <div className="
//                     font-semibold
//                     text-slate-800
//                     dark:text-slate-200
//                   ">
//                     {
//                       `${firstName} ${lastName}`
//                         .trim() ||
//                       'Employee'
//                     }
//                   </div>

//                   <div className="
//                     text-slate-500
//                   ">
//                     {email}
//                   </div>

//                 </div>

//               </div>


//               <button
//                 type="button"
//                 onClick={() =>
//                   handleSwitchMode(
//                     'employee_login'
//                   )
//                 }
//                 className="
//                   w-full
//                   py-3
//                   bg-indigo-600
//                   hover:bg-indigo-500
//                   text-white
//                   text-xs
//                   font-bold
//                   rounded-xl
//                   transition
//                   shadow-md
//                   cursor-pointer
//                 "
//               >
//                 Back to Staff Login
//               </button>

//             </div>

//           ) : (

//             <form
//               onSubmit={
//                 handleDirectEmployeeSignup
//               }
//               className="
//                 space-y-4
//               "
//             >

//               <div className="
//                 bg-emerald-50
//                 dark:bg-emerald-950/40
//                 border
//                 border-emerald-200
//                 dark:border-emerald-800
//                 p-3
//                 rounded-xl
//                 text-emerald-900
//                 dark:text-emerald-200
//                 text-xs
//                 flex
//                 items-start
//                 gap-2
//               ">

//                 <Sparkles className="
//                   w-4
//                   h-4
//                   text-emerald-600
//                   shrink-0
//                   mt-0.5
//                 " />

//                 <div>
//                   <strong>
//                     Approval Required:
//                   </strong>{' '}
//                   Submit your details to the
//                   administrator. Your account becomes
//                   active only after approval.
//                 </div>

//               </div>


//               <div className="
//                 grid
//                 grid-cols-1
//                 sm:grid-cols-2
//                 gap-3
//               ">

//                 <div className="
//                   space-y-1.5
//                 ">

//                   <label className="
//                     text-xs
//                     font-bold
//                     text-slate-700
//                     dark:text-slate-300
//                   ">
//                     First Name
//                   </label>


//                   <input
//                     id="signup-first-name-input"
//                     type="text"
//                     value={
//                       firstName
//                     }
//                     onChange={(e) =>
//                       setFirstName(
//                         e.target.value
//                       )
//                     }
//                     placeholder="e.g. David"
//                     required
//                     className="
//                       w-full
//                       text-sm
//                       border
//                       border-slate-300
//                       dark:border-slate-700
//                       bg-slate-50
//                       dark:bg-slate-800
//                       rounded-xl
//                       px-3.5
//                       py-2.5
//                       text-slate-900
//                       dark:text-white
//                       focus:outline-none
//                       focus:ring-2
//                       focus:ring-indigo-500
//                     "
//                   />

//                 </div>


//                 <div className="
//                   space-y-1.5
//                 ">

//                   <label className="
//                     text-xs
//                     font-bold
//                     text-slate-700
//                     dark:text-slate-300
//                   ">
//                     Last Name
//                   </label>


//                   <input
//                     id="signup-last-name-input"
//                     type="text"
//                     value={
//                       lastName
//                     }
//                     onChange={(e) =>
//                       setLastName(
//                         e.target.value
//                       )
//                     }
//                     placeholder="e.g. Miller"
//                     required
//                     className="
//                       w-full
//                       text-sm
//                       border
//                       border-slate-300
//                       dark:border-slate-700
//                       bg-slate-50
//                       dark:bg-slate-800
//                       rounded-xl
//                       px-3.5
//                       py-2.5
//                       text-slate-900
//                       dark:text-white
//                       focus:outline-none
//                       focus:ring-2
//                       focus:ring-indigo-500
//                     "
//                   />

//                 </div>

//               </div>


//               <div className="
//                 space-y-1.5
//               ">

//                 <label className="
//                   text-xs
//                   font-bold
//                   text-slate-700
//                   dark:text-slate-300
//                 ">
//                   Email Address
//                 </label>


//                 <input
//                   id="signup-email-input"
//                   type="email"
//                   value={email}
//                   onChange={(e) =>
//                     setEmail(
//                       e.target.value
//                     )
//                   }
//                   placeholder="e.g. david.miller@company.com"
//                   required
//                   className="
//                     w-full
//                     text-sm
//                     border
//                     border-slate-300
//                     dark:border-slate-700
//                     bg-slate-50
//                     dark:bg-slate-800
//                     rounded-xl
//                     px-3.5
//                     py-2.5
//                     text-slate-900
//                     dark:text-white
//                     focus:outline-none
//                     focus:ring-2
//                     focus:ring-indigo-500
//                   "
//                 />

//               </div>


//               <div className="
//                 space-y-1.5
//               ">

//                 <label className="
//                   text-xs
//                   font-bold
//                   text-slate-700
//                   dark:text-slate-300
//                 ">
//                   Create Account Password
//                 </label>


//                 <div className="
//                   relative
//                 ">

//                   <input
//                     id="signup-password-input"
//                     type={
//                       showPassword
//                         ? 'text'
//                         : 'password'
//                     }
//                     value={
//                       password
//                     }
//                     onChange={(e) =>
//                       setPassword(
//                         e.target.value
//                       )
//                     }
//                     placeholder="Minimum 4 characters"
//                     required
//                     minLength={4}
//                     className="
//                       w-full
//                       text-sm
//                       border
//                       border-slate-300
//                       dark:border-slate-700
//                       bg-slate-50
//                       dark:bg-slate-800
//                       rounded-xl
//                       px-3.5
//                       py-2.5
//                       text-slate-900
//                       dark:text-white
//                       focus:outline-none
//                       focus:ring-2
//                       focus:ring-indigo-500
//                       pr-10
//                     "
//                   />


//                   <button
//                     type="button"
//                     onClick={() =>
//                       setShowPassword(
//                         !showPassword
//                       )
//                     }
//                     className="
//                       absolute
//                       right-3
//                       top-3
//                       text-slate-400
//                       cursor-pointer
//                     "
//                     tabIndex={-1}
//                   >

//                     {showPassword

//                       ? (
//                         <EyeOff className="
//                           w-4
//                           h-4
//                         " />
//                       )

//                       : (
//                         <Eye className="
//                           w-4
//                           h-4
//                         " />
//                       )
//                     }

//                   </button>

//                 </div>

//               </div>


//               <div className="
//                 space-y-1.5
//               ">

//                 <label className="
//                   text-xs
//                   font-bold
//                   text-slate-700
//                   dark:text-slate-300
//                 ">
//                   Confirm Password
//                 </label>


//                 <input
//                   id="signup-confirm-password-input"
//                   type={
//                     showPassword
//                       ? 'text'
//                       : 'password'
//                   }
//                   value={
//                     confirmPassword
//                   }
//                   onChange={(e) =>
//                     setConfirmPassword(
//                       e.target.value
//                     )
//                   }
//                   placeholder="Re-enter your password"
//                   required
//                   className="
//                     w-full
//                     text-sm
//                     border
//                     border-slate-300
//                     dark:border-slate-700
//                     bg-slate-50
//                     dark:bg-slate-800
//                     rounded-xl
//                     px-3.5
//                     py-2.5
//                     text-slate-900
//                     dark:text-white
//                     focus:outline-none
//                     focus:ring-2
//                     focus:ring-indigo-500
//                   "
//                 />

//               </div>


//               <button
//                 type="submit"
//                 disabled={
//                   isSubmitting
//                 }
//                 className="
//                   w-full
//                   py-3
//                   bg-emerald-600
//                   hover:bg-emerald-500
//                   text-white
//                   text-xs
//                   font-bold
//                   rounded-xl
//                   transition
//                   shadow-md
//                   flex
//                   items-center
//                   justify-center
//                   gap-2
//                   cursor-pointer
//                   disabled:opacity-50
//                 "
//               >

//                 {isSubmitting ? (

//                   <>
//                     <RefreshCw className="
//                       w-4
//                       h-4
//                       animate-spin
//                     " />

//                     <span>
//                       Sending Request...
//                     </span>
//                   </>

//                 ) : (

//                   <>
//                     <FolderPlus className="
//                       w-4
//                       h-4
//                     " />

//                     <span>
//                       Submit Sign-Up Request
//                     </span>
//                   </>

//                 )}

//               </button>


//               <div className="
//                 text-center
//                 pt-2
//               ">

//                 <button
//                   type="button"
//                   onClick={() =>
//                     handleSwitchMode(
//                       'employee_login'
//                     )
//                   }
//                   className="
//                     text-xs
//                     text-slate-500
//                     hover:text-slate-700
//                     dark:hover:text-slate-300
//                     cursor-pointer
//                   "
//                 >
//                   Already have an account? Sign in here →
//                 </button>

//               </div>

//             </form>

//           )

//         )}


//         {/* ===============================================================
//             ADMIN LOGIN
//         ================================================================ */}

//         {mode ===
//           'admin_login' && (

//           <form
//             onSubmit={
//               handleAdminLogin
//             }
//             className="
//               space-y-4
//             "
//           >

//             <div className="
//               bg-indigo-50
//               dark:bg-indigo-950/40
//               border
//               border-indigo-200
//               dark:border-indigo-800
//               p-3.5
//               rounded-xl
//               text-indigo-900
//               dark:text-indigo-200
//               text-xs
//               space-y-1
//             ">

//               <div className="
//                 font-bold
//                 flex
//                 items-center
//                 gap-1.5
//               ">

//                 <ShieldCheck className="
//                   w-4
//                   h-4
//                   text-indigo-600
//                 " />

//                 <span>
//                   Secure Administrator Portal
//                 </span>

//               </div>


//               <p className="
//                 text-slate-600
//                 dark:text-slate-300
//                 text-[11px]
//               ">
//                 Use an authorized administrator
//                 account to access central monitoring
//                 and capture controls.
//               </p>

//             </div>


//             <div className="
//               space-y-1.5
//             ">

//               <label className="
//                 text-xs
//                 font-bold
//                 text-slate-700
//                 dark:text-slate-300
//               ">
//                 Admin Email Address
//               </label>


//               <input
//                 id="admin-login-email"
//                 type="email"
//                 value={
//                   email
//                 }
//                 onChange={(e) =>
//                   setEmail(
//                     e.target.value
//                   )
//                 }
//                 placeholder="Enter admin email"
//                 autoComplete="username"
//                 required
//                 className="
//                   w-full
//                   text-sm
//                   border
//                   border-slate-300
//                   dark:border-slate-700
//                   bg-slate-50
//                   dark:bg-slate-800
//                   rounded-xl
//                   px-3.5
//                   py-2.5
//                   text-slate-900
//                   dark:text-white
//                   font-mono
//                   focus:outline-none
//                   focus:ring-2
//                   focus:ring-indigo-500
//                 "
//               />

//             </div>


//             <div className="
//               space-y-1.5
//             ">

//               <label className="
//                 text-xs
//                 font-bold
//                 text-slate-700
//                 dark:text-slate-300
//               ">
//                 Admin Password
//               </label>


//               <div className="
//                 relative
//               ">

//                 <input
//                   id="admin-login-password"
//                   type={
//                     showPassword
//                       ? 'text'
//                       : 'password'
//                   }
//                   value={
//                     adminPassword
//                   }
//                   onChange={(e) =>
//                     setAdminPassword(
//                       e.target.value
//                     )
//                   }
//                   placeholder="Enter admin password"
//                   autoComplete="current-password"
//                   required
//                   className="
//                     w-full
//                     text-sm
//                     border
//                     border-slate-300
//                     dark:border-slate-700
//                     bg-slate-50
//                     dark:bg-slate-800
//                     rounded-xl
//                     px-3.5
//                     py-2.5
//                     text-slate-900
//                     dark:text-white
//                     focus:outline-none
//                     focus:ring-2
//                     focus:ring-indigo-500
//                     pr-10
//                   "
//                 />


//                 <button
//                   type="button"
//                   onClick={() =>
//                     setShowPassword(
//                       !showPassword
//                     )
//                   }
//                   className="
//                     absolute
//                     right-3
//                     top-3
//                     text-slate-400
//                     hover:text-slate-600
//                     dark:hover:text-slate-200
//                     cursor-pointer
//                   "
//                   tabIndex={-1}
//                 >

//                   {showPassword

//                     ? (
//                       <EyeOff className="
//                         w-4
//                         h-4
//                       " />
//                     )

//                     : (
//                       <Eye className="
//                         w-4
//                         h-4
//                       " />
//                     )
//                   }

//                 </button>

//               </div>

//             </div>


//             <button
//               type="submit"
//               disabled={
//                 isSubmitting
//               }
//               className="
//                 w-full
//                 py-3
//                 bg-indigo-600
//                 hover:bg-indigo-500
//                 text-white
//                 text-xs
//                 font-bold
//                 rounded-xl
//                 transition
//                 shadow-md
//                 flex
//                 items-center
//                 justify-center
//                 gap-2
//                 cursor-pointer
//                 disabled:opacity-50
//               "
//             >

//               {isSubmitting ? (

//                 <>
//                   <RefreshCw className="
//                     w-4
//                     h-4
//                     animate-spin
//                   " />

//                   <span>
//                     Signing in...
//                   </span>
//                 </>

//               ) : (

//                 <>
//                   <ShieldCheck className="
//                     w-4
//                     h-4
//                   " />

//                   <span>
//                     Enter Admin Dashboard
//                   </span>
//                 </>

//               )}

//             </button>

//           </form>

//         )}


//         {/* ===============================================================
//             RESET PASSWORD
//         ================================================================ */}

//         {mode ===
//           'reset_password' && (

//           <form
//             onSubmit={
//               handleResetPassword
//             }
//             className="
//               space-y-4
//             "
//           >

//             <div className="
//               bg-amber-50
//               dark:bg-amber-950/40
//               border
//               border-amber-200
//               dark:border-amber-800
//               p-3.5
//               rounded-xl
//               text-amber-900
//               dark:text-amber-200
//               text-xs
//               space-y-1
//             ">

//               <div className="
//                 font-bold
//                 flex
//                 items-center
//                 gap-1.5
//               ">

//                 <RotateCcw className="
//                   w-4
//                   h-4
//                   text-amber-600
//                 " />

//                 <span>
//                   Password Reset
//                 </span>

//               </div>


//               <p className="
//                 text-slate-600
//                 dark:text-slate-300
//                 text-[11px]
//               ">
//                 For security, no default
//                 password is shown or applied
//                 from this screen. Please contact
//                 an administrator to reset your
//                 account password.
//               </p>

//             </div>


//             <button
//               type="submit"
//               className="
//                 w-full
//                 py-3
//                 bg-amber-600
//                 hover:bg-amber-500
//                 text-white
//                 text-xs
//                 font-bold
//                 rounded-xl
//                 transition
//                 shadow-md
//                 cursor-pointer
//               "
//             >
//               Contact Administrator for Reset
//             </button>


//             <button
//               type="button"
//               onClick={() =>
//                 handleSwitchMode(
//                   'employee_login'
//                 )
//               }
//               className="
//                 w-full
//                 text-xs
//                 text-slate-500
//                 hover:text-slate-700
//                 dark:hover:text-slate-300
//                 cursor-pointer
//               "
//             >
//               ← Back to Staff Login
//             </button>

//           </form>

//         )}


//         {/* ===============================================================
//             CHANGE EMPLOYEE PASSWORD
//         ================================================================ */}

//         {mode ===
//           'change_password' && (

//           <form
//             onSubmit={
//               handleChangePassword
//             }
//             className="
//               space-y-4
//             "
//           >

//             <div className="
//               bg-indigo-50
//               dark:bg-indigo-950/40
//               border
//               border-indigo-200
//               dark:border-indigo-800
//               p-3.5
//               rounded-xl
//               text-indigo-900
//               dark:text-indigo-200
//               text-xs
//               space-y-1
//             ">

//               <div className="
//                 font-bold
//                 flex
//                 items-center
//                 gap-1.5
//               ">

//                 <KeyRound className="
//                   w-4
//                   h-4
//                   text-indigo-600
//                 " />

//                 <span>
//                   Change Your Password
//                 </span>

//               </div>


//               <p className="
//                 text-slate-600
//                 dark:text-slate-300
//                 text-[11px]
//               ">
//                 This form is for employee
//                 workstation accounts only.
//                 Administrator passwords are
//                 managed securely by the central
//                 admin system.
//               </p>

//             </div>


//             <div className="
//               space-y-1.5
//             ">

//               <label className="
//                 text-xs
//                 font-bold
//                 text-slate-700
//                 dark:text-slate-300
//               ">
//                 Account Email Address
//               </label>


//               <input
//                 id="change-password-email"
//                 type="email"
//                 value={
//                   email
//                 }
//                 onChange={(e) =>
//                   setEmail(
//                     e.target.value
//                   )
//                 }
//                 placeholder="e.g. employee@company.com"
//                 required
//                 className="
//                   w-full
//                   text-sm
//                   border
//                   border-slate-300
//                   dark:border-slate-700
//                   bg-slate-50
//                   dark:bg-slate-800
//                   rounded-xl
//                   px-3.5
//                   py-2.5
//                   text-slate-900
//                   dark:text-white
//                   focus:outline-none
//                   focus:ring-2
//                   focus:ring-indigo-500
//                 "
//               />

//             </div>


//             <div className="
//               space-y-1.5
//             ">

//               <label className="
//                 text-xs
//                 font-bold
//                 text-slate-700
//                 dark:text-slate-300
//               ">
//                 Current Password
//               </label>


//               <input
//                 id="change-password-old"
//                 type={
//                   showPassword
//                     ? 'text'
//                     : 'password'
//                 }
//                 value={
//                   oldPassword
//                 }
//                 onChange={(e) =>
//                   setOldPassword(
//                     e.target.value
//                   )
//                 }
//                 placeholder="Enter your current password"
//                 required
//                 className="
//                   w-full
//                   text-sm
//                   border
//                   border-slate-300
//                   dark:border-slate-700
//                   bg-slate-50
//                   dark:bg-slate-800
//                   rounded-xl
//                   px-3.5
//                   py-2.5
//                   text-slate-900
//                   dark:text-white
//                   focus:outline-none
//                   focus:ring-2
//                   focus:ring-indigo-500
//                 "
//               />

//             </div>


//             <div className="
//               space-y-1.5
//             ">

//               <label className="
//                 text-xs
//                 font-bold
//                 text-slate-700
//                 dark:text-slate-300
//               ">
//                 New Password
//               </label>


//               <input
//                 id="change-password-new"
//                 type={
//                   showPassword
//                     ? 'text'
//                     : 'password'
//                 }
//                 value={
//                   newPassword
//                 }
//                 onChange={(e) =>
//                   setNewPassword(
//                     e.target.value
//                   )
//                 }
//                 placeholder="Minimum 4 characters"
//                 required
//                 minLength={4}
//                 className="
//                   w-full
//                   text-sm
//                   border
//                   border-slate-300
//                   dark:border-slate-700
//                   bg-slate-50
//                   dark:bg-slate-800
//                   rounded-xl
//                   px-3.5
//                   py-2.5
//                   text-slate-900
//                   dark:text-white
//                   focus:outline-none
//                   focus:ring-2
//                   focus:ring-indigo-500
//                 "
//               />

//             </div>


//             <div className="
//               space-y-1.5
//             ">

//               <label className="
//                 text-xs
//                 font-bold
//                 text-slate-700
//                 dark:text-slate-300
//               ">
//                 Confirm New Password
//               </label>


//               <input
//                 id="change-password-confirm"
//                 type={
//                   showPassword
//                     ? 'text'
//                     : 'password'
//                 }
//                 value={
//                   confirmPassword
//                 }
//                 onChange={(e) =>
//                   setConfirmPassword(
//                     e.target.value
//                   )
//                 }
//                 placeholder="Re-enter your new password"
//                 required
//                 className="
//                   w-full
//                   text-sm
//                   border
//                   border-slate-300
//                   dark:border-slate-700
//                   bg-slate-50
//                   dark:bg-slate-800
//                   rounded-xl
//                   px-3.5
//                   py-2.5
//                   text-slate-900
//                   dark:text-white
//                   focus:outline-none
//                   focus:ring-2
//                   focus:ring-indigo-500
//                 "
//               />

//             </div>


//             <button
//               type="submit"
//               disabled={
//                 isSubmitting
//               }
//               className="
//                 w-full
//                 py-3
//                 bg-indigo-600
//                 hover:bg-indigo-500
//                 text-white
//                 text-xs
//                 font-bold
//                 rounded-xl
//                 transition
//                 shadow-md
//                 flex
//                 items-center
//                 justify-center
//                 gap-2
//                 cursor-pointer
//                 disabled:opacity-50
//               "
//             >

//               {isSubmitting ? (

//                 <>
//                   <RefreshCw className="
//                     w-4
//                     h-4
//                     animate-spin
//                   " />

//                   <span>
//                     Updating Password...
//                   </span>
//                 </>

//               ) : (

//                 <>
//                   <KeyRound className="
//                     w-4
//                     h-4
//                   " />

//                   <span>
//                     Update Password
//                   </span>
//                 </>

//               )}

//             </button>


//             <div className="
//               flex
//               items-center
//               justify-between
//               pt-2
//             ">

//               <button
//                 type="button"
//                 onClick={() =>
//                   handleSwitchMode(
//                     'employee_login'
//                   )
//                 }
//                 className="
//                   text-xs
//                   text-slate-500
//                   hover:text-slate-700
//                   dark:hover:text-slate-300
//                   cursor-pointer
//                 "
//               >
//                 ← Back to Staff Login
//               </button>


//               <button
//                 type="button"
//                 onClick={() =>
//                   handleSwitchMode(
//                     'reset_password'
//                   )
//                 }
//                 className="
//                   text-xs
//                   text-amber-600
//                   dark:text-amber-400
//                   hover:underline
//                   cursor-pointer
//                 "
//               >
//                 Forgot old password? Request reset →
//               </button>

//             </div>

//           </form>

//         )}

//       </div>

//     </div>

//   );
// };
import React, {
  useEffect,
  useState,
} from 'react';

import {
  AppUser,
} from '../types';

import {
  getStoredUsers,
  saveStoredUsers,
  setActiveSessionUser,
} from '../lib/userStore';

import {
  apiFetch,
} from '../lib/api';

import {
  ShieldCheck,
  User,
  Eye,
  EyeOff,
  KeyRound,
  AlertCircle,
  ArrowRight,
  RefreshCw,
  Sparkles,
  FolderPlus,
  RotateCcw,
  Clock,
} from 'lucide-react';


/* ==========================================================================
   TYPES
========================================================================== */

interface AuthScreenProps {
  onLoginSuccess:
    (user: AppUser) => void;

  onAdminConfirmationDispatched?:
    (code: string) => void;

  allUsers?: AppUser[];
}


type AuthMode =
  | 'admin_login'
  | 'employee_login'
  | 'employee_signup'
  | 'reset_password'
  | 'reset_confirm'
  | 'change_password';


/* ==========================================================================
   BACKEND URL
========================================================================== */

const getBackendUrl =
  (): string => {

    const configured =
      import.meta.env
        .VITE_BACKEND_URL
        ?.trim();


    if (configured) {
      return configured
        .replace(
          /\/$/,
          ''
        );
    }

     // SAFETY: in `npm run dev` never fall back to the LIVE worker.
    if (import.meta.env.DEV) {
    return 'http://localhost:3001';
    }

    return 'https://workmonitor.webtester976.workers.dev';
  };


/* ==========================================================================
   AUTH SCREEN
========================================================================== */

export const AuthScreen:
React.FC<AuthScreenProps> = ({
  onLoginSuccess,
}) => {

  /* ========================================================================
     MODE
  ======================================================================== */

  const [
    mode,
    setMode,
  ] =
    useState<AuthMode>(
      'employee_login'
    );


  /* ========================================================================
     FORM STATE
  ======================================================================== */

  const [
    email,
    setEmail,
  ] =
    useState('');


  const [
    firstName,
    setFirstName,
  ] =
    useState('');


  const [
    lastName,
    setLastName,
  ] =
    useState('');


  const [
    password,
    setPassword,
  ] =
    useState('');


  const [
    confirmPassword,
    setConfirmPassword,
  ] =
    useState('');


  const [
    oldPassword,
    setOldPassword,
  ] =
    useState('');


  const [
    newPassword,
    setNewPassword,
  ] =
    useState('');


  const [
    adminPassword,
    setAdminPassword,
  ] =
    useState('');


  const [
    showPassword,
    setShowPassword,
  ] =
    useState(false);


  const [
    errorMsg,
    setErrorMsg,
  ] =
    useState('');


  const [
    statusNotice,
    setStatusNotice,
  ] =
    useState('');


  const [
    isSubmitting,
    setIsSubmitting,
  ] =
    useState(false);

  // Forgot / reset password
  const [
    resetAccountType,
    setResetAccountType,
  ] =
    useState<'employee' | 'admin'>(
      'employee'
    );

  const [
    resetToken,
    setResetToken,
  ] =
    useState('');

  // Open the "set new password" screen when the user arrives from the reset email link.
  useEffect(() => {
    const params =
      new URLSearchParams(
        window.location.search
      );

    const token =
      params.get(
        'reset_token'
      );

    if (token) {
      setResetToken(
        token
      );

      setMode(
        'reset_confirm'
      );

      // Remove the token from the address bar so it is not kept in browser history.
      params.delete(
        'reset_token'
      );

      const query =
        params.toString();

      window.history.replaceState(
        {},
        '',
        window.location.pathname +
          (query
            ? `?${query}`
            : '') +
          window.location.hash
      );
    }
  }, []);


  const [
    signupWaiting,
    setSignupWaiting,
  ] =
    useState(false);


  /* ========================================================================
     SWITCH MODE
  ======================================================================== */

  const handleSwitchMode =
    (
      newMode: AuthMode
    ) => {

      setMode(
        newMode
      );

      setErrorMsg(
        ''
      );

      setStatusNotice(
        ''
      );

      setPassword(
        ''
      );

      setConfirmPassword(
        ''
      );

      setOldPassword(
        ''
      );

      setNewPassword(
        ''
      );

      setAdminPassword(
        ''
      );

      setShowPassword(
        false
      );


      if (
        newMode !==
        'employee_signup'
      ) {
        setSignupWaiting(
          false
        );
      }
    };


  /* ========================================================================
     ADMIN LOGIN
     Secure central D1 login.
     Real admin password is NEVER stored in frontend/localStorage.
  ======================================================================== */

  const handleAdminLogin =
    async (
      e?: React.FormEvent
    ) => {

      if (e) {
        e.preventDefault();
      }


      setErrorMsg(
        ''
      );

      setStatusNotice(
        ''
      );


      const targetEmail =
        email
          .trim()
          .toLowerCase();


      if (
        !targetEmail
      ) {

        setErrorMsg(
          'Please enter your admin email address.'
        );

        return;
      }


      if (
        !adminPassword
      ) {

        setErrorMsg(
          'Please enter your admin password.'
        );

        return;
      }


      setIsSubmitting(
        true
      );

      setStatusNotice(
        'Authenticating administrator...'
      );


      try {

        const response =
          await apiFetch(
            '/api/login-admin',
            {
              method:
                'POST',

              headers: {
                'Content-Type':
                  'application/json',
              },

              body:
                JSON.stringify({
                  email:
                    targetEmail,

                  password:
                    adminPassword,
                }),
            }
          );


        let data:
          any =
          null;


        try {

          data =
            await response
              .json();

        } catch {

          data =
            null;
        }


        if (
          !response.ok ||
          !data?.success ||
          !data?.admin
        ) {

          throw new Error(
            data?.error ||
            (
              response.status ===
              401

                ? 'Incorrect admin email or password.'

                : `Admin login failed (${response.status}).`
            )
          );
        }


        const centralAdmin =
          data.admin;


        const admin:
          AppUser = {

          id:
            centralAdmin.id,

          name:
            centralAdmin.name,

          email:
            String(
              centralAdmin.email ||
              targetEmail
            )
              .trim()
              .toLowerCase(),

          /*
           * IMPORTANT:
           * Never store the real admin
           * password in localStorage.
           */
          password:
            '',

          role:
            'admin',

          approved:
            true,

          createdAt:
            centralAdmin.createdAt ||
            new Date()
              .toISOString(),

          lastActive:
            centralAdmin.lastActive ||
            new Date()
              .toISOString(),
        };


        /*
         * Remove any old cached admin
         * profile and store only the
         * safe admin profile.
         */
        const localUsers =
          getStoredUsers();


        const withoutOldAdmins =
          localUsers.filter(
            (user) =>
              user.role !==
              'admin'
          );


        saveStoredUsers([
          admin,
          ...withoutOldAdmins,
        ]);


        // ====================================================
        // SAVE ADMIN SESSION
        // ====================================================

        if (
          !data?.token ||
          !data?.expiresAt
        ) {
          throw new Error(
            'Admin session token was not returned by the server.'
          );
        }


        localStorage.setItem(
          'workmonitor_admin_token',
          String(data.token)
        );


        localStorage.setItem(
          'workmonitor_admin_token_expires_at',
          String(data.expiresAt)
        );


        localStorage.setItem(
          'workmonitor_admin_user',
          JSON.stringify(admin)
        );

        // Cache the complete admin bootstrap so the dashboard does not poll
        // employees, pending approvals, or capture settings on a timer.
        if (data?.bootstrap) {
          localStorage.setItem(
            'workmonitor_admin_bootstrap',
            JSON.stringify(data.bootstrap)
          );
        }


        setActiveSessionUser(
          admin
        );


        /*
         * Clear entered admin password
         * immediately after successful
         * authentication.
         */
        setAdminPassword(
          ''
        );


        setStatusNotice(
          ''
        );


        onLoginSuccess(
          admin
        );

      } catch (
        err: any
      ) {

        console.error(
          'Central admin login error:',
          err
        );


        setStatusNotice(
          ''
        );


        setErrorMsg(
          String(
            err?.message ||
            'Unable to log in as administrator.'
          )
        );

      } finally {

        setIsSubmitting(
          false
        );
      }
    };


  /* ========================================================================
     EMPLOYEE LOGIN
  ======================================================================== */

  const handleEmployeeLogin =
    async (
      e?: React.FormEvent
    ) => {

      if (e) {
        e.preventDefault();
      }


      setErrorMsg(
        ''
      );

      setStatusNotice(
        ''
      );


      const targetEmail =
        email
          .trim()
          .toLowerCase();


      if (
        !targetEmail
      ) {

        setErrorMsg(
          'Please enter your employee email address.'
        );

        return;
      }


      if (
        !password
      ) {

        setErrorMsg(
          'Password is required. Please enter your password to log in.'
        );

        return;
      }


      setIsSubmitting(
        true
      );


      setStatusNotice(
        'Authenticating with the central server...'
      );


      try {

        const backendUrl =
          getBackendUrl();


        const response =
          await fetch(
            `${backendUrl}/api/login-employee`,
            {
              method:
                'POST',

              headers: {
                'Content-Type':
                  'application/json',
              },

              body:
                JSON.stringify({
                  email:
                    targetEmail,

                  password,
                }),
            }
          );


        let data:
          any =
          null;


        try {

          data =
            await response
              .json();

        } catch {

          data =
            null;
        }


        if (
          !response.ok ||
          !data?.success ||
          !data?.employee
        ) {

          throw new Error(
            data?.error ||
            (
              response.status ===
              401

                ? 'Invalid email or password.'

                : `Central login failed (${response.status}).`
            )
          );
        }


        const centralEmployee =
          data.employee;

        // Cache capture policy returned by login. The employee dashboard
        // reads this locally instead of polling /api/capture-settings.
        if (data?.bootstrap?.captureSettings) {
          localStorage.setItem(
            'workmonitor_employee_capture_settings',
            JSON.stringify(data.bootstrap.captureSettings)
          );
        }


        const employee:
          AppUser = {

          id:
            centralEmployee.id,

          name:
            centralEmployee.name,

          email:
            String(
              centralEmployee.email ||
              targetEmail
            )
              .trim()
              .toLowerCase(),

          password:
            centralEmployee.password ||
            password,

          role:
            'employee',

          approved:
            true,

          createdAt:
            centralEmployee.createdAt ||
            new Date()
              .toISOString(),

          lastActive:
            new Date()
              .toISOString(),
        };


        const localUsers =
          getStoredUsers();


        const withoutOldCopy =
          localUsers.filter(
            (user) =>
              user.id !==
                employee.id &&
              user.email
                .toLowerCase() !==
                employee.email
                  .toLowerCase()
          );


        saveStoredUsers([
          ...withoutOldCopy,
          employee,
        ]);


        setActiveSessionUser(
          employee
        );


        setStatusNotice(
          `✅ Welcome back, ${employee.name}!`
        );


        onLoginSuccess(
          employee
        );

      } catch (
        err: any
      ) {

        console.error(
          'Central employee login error:',
          err
        );


        const message =
          String(
            err?.message ||
            ''
          );


        if (
          message.includes(
            'Failed to fetch'
          ) ||
          message.includes(
            'NetworkError'
          )
        ) {

          setErrorMsg(
            'Cannot reach the central login server. Please check your internet connection and try again.'
          );

        } else {

          setErrorMsg(
            message ||
            'Unable to log in. Please verify your email and password.'
          );
        }

      } finally {

        setIsSubmitting(
          false
        );
      }
    };


  /* ========================================================================
     EMPLOYEE SIGNUP
  ======================================================================== */

  const handleDirectEmployeeSignup =
    async (
      e: React.FormEvent
    ) => {

      e.preventDefault();


      setErrorMsg(
        ''
      );

      setStatusNotice(
        ''
      );


      const trimmedFirstName =
        firstName.trim();


      const trimmedLastName =
        lastName.trim();


      const trimmedName =
        `${trimmedFirstName} ${trimmedLastName}`
          .trim();


      const normalizedEmail =
        email
          .trim()
          .toLowerCase();


      if (
        !trimmedFirstName ||
        !trimmedLastName ||
        !normalizedEmail
      ) {

        setErrorMsg(
          'Please enter your first name, last name and email address.'
        );

        return;
      }


      if (
        !password
      ) {

        setErrorMsg(
          'Please create a password for your account.'
        );

        return;
      }


      if (
        password.length <
        4
      ) {

        setErrorMsg(
          'Password must be at least 4 characters long.'
        );

        return;
      }


      if (
        password !==
        confirmPassword
      ) {

        setErrorMsg(
          'Passwords do not match. Please verify your password confirmation.'
        );

        return;
      }


      setIsSubmitting(
        true
      );


      setStatusNotice(
        'Sending your signup request to the administrator...'
      );


      try {

        const backendUrl =
          getBackendUrl();


        const proposedId =
          `pending-${Date.now()}`;


        const response =
          await fetch(
            `${backendUrl}/api/request-signup`,
            {
              method:
                'POST',

              headers: {
                'Content-Type':
                  'application/json',
              },

              body:
                JSON.stringify({
                  id:
                    proposedId,

                  firstName:
                    trimmedFirstName,

                  lastName:
                    trimmedLastName,

                  name:
                    trimmedName,

                  email:
                    normalizedEmail,

                  password,
                }),
            }
          );


        let data:
          any =
          null;


        try {

          data =
            await response
              .json();

        } catch {

          data =
            null;
        }


        if (
          !response.ok ||
          !data?.success
        ) {

          if (
            data?.pending
          ) {

            setSignupWaiting(
              true
            );

            setStatusNotice(
              ''
            );

            return;
          }


          throw new Error(
            data?.error ||
            `Signup request failed (${response.status}).`
          );
        }


        setSignupWaiting(
          true
        );


        setStatusNotice(
          ''
        );


        setPassword(
          ''
        );


        setConfirmPassword(
          ''
        );

      } catch (
        err: any
      ) {

        console.error(
          'Central signup request error:',
          err
        );


        const message =
          String(
            err?.message ||
            ''
          );


        if (
          message.includes(
            'Failed to fetch'
          ) ||
          message.includes(
            'NetworkError'
          )
        ) {

          setErrorMsg(
            'Cannot reach the central signup server. Please check your internet connection and try again.'
          );

        } else {

          setErrorMsg(
            message ||
            'Failed to send signup request.'
          );
        }

      } finally {

        setIsSubmitting(
          false
        );
      }
    };


  /* ========================================================================
     PASSWORD RESET
  ======================================================================== */

  // Step 1: ask the server to email a reset link.
  const handleResetPassword =
    async (
      e: React.FormEvent
    ) => {

      e.preventDefault();

      setErrorMsg(
        ''
      );

      setStatusNotice(
        ''
      );

      const targetEmail =
        email
          .trim()
          .toLowerCase();

      if (
        !targetEmail
      ) {

        setErrorMsg(
          'Please enter your registered email address.'
        );

        return;
      }

      setIsSubmitting(
        true
      );

      try {

        const response =
          await fetch(
            `${getBackendUrl()}/api/forgot-password`,
            {
              method:
                'POST',

              headers: {
                'Content-Type':
                  'application/json',
              },

              body:
                JSON.stringify({
                  email:
                    targetEmail,

                  accountType:
                    resetAccountType,
                }),
            }
          );

        const data =
          await response
            .json()
            .catch(
              () => ({})
            );

        if (
          !response.ok ||
          !data?.success
        ) {

          setErrorMsg(
            data?.error ||
            'Could not send the reset link. Please try again.'
          );

          return;
        }

        setStatusNotice(
          data.message ||
          'If this email is registered, a password reset link has been sent.'
        );

      } catch {

        setErrorMsg(
          'Cannot reach the server. Please check your internet connection and try again.'
        );

      } finally {

        setIsSubmitting(
          false
        );
      }
    };


  // Step 2: save the new password using the token from the email link.
  const handleConfirmReset =
    async (
      e: React.FormEvent
    ) => {

      e.preventDefault();

      setErrorMsg(
        ''
      );

      setStatusNotice(
        ''
      );

      if (
        newPassword.length <
        6
      ) {

        setErrorMsg(
          'New password must be at least 6 characters long.'
        );

        return;
      }

      if (
        newPassword !==
        confirmPassword
      ) {

        setErrorMsg(
          'New password and confirmation do not match.'
        );

        return;
      }

      setIsSubmitting(
        true
      );

      try {

        const response =
          await fetch(
            `${getBackendUrl()}/api/reset-password`,
            {
              method:
                'POST',

              headers: {
                'Content-Type':
                  'application/json',
              },

              body:
                JSON.stringify({
                  token:
                    resetToken,

                  newPassword,
                }),
            }
          );

        const data =
          await response
            .json()
            .catch(
              () => ({})
            );

        if (
          !response.ok ||
          !data?.success
        ) {

          setErrorMsg(
            data?.error ||
            'This reset link is invalid or has expired.'
          );

          return;
        }

        setResetToken(
          ''
        );

        handleSwitchMode(
          data.accountType ===
            'admin'
            ? 'admin_login'
            : 'employee_login'
        );

        setStatusNotice(
          'Password updated. Please log in with your new password.'
        );

      } catch {

        setErrorMsg(
          'Cannot reach the server. Please check your internet connection and try again.'
        );

      } finally {

        setIsSubmitting(
          false
        );
      }
    };


  /* ========================================================================
     CHANGE EMPLOYEE PASSWORD

     NOTE:
     Admin passwords are intentionally not handled here.
     Admin credentials are stored securely in the D1 admins table.
  ======================================================================== */

  const handleChangePassword =
    async (
      e: React.FormEvent
    ) => {

      e.preventDefault();


      setErrorMsg(
        ''
      );

      setStatusNotice(
        ''
      );


      const targetEmail =
        email
          .trim()
          .toLowerCase();


      if (
        !targetEmail
      ) {

        setErrorMsg(
          'Please enter your account email address.'
        );

        return;
      }


      if (
        !oldPassword
      ) {

        setErrorMsg(
          'Please enter your current password.'
        );

        return;
      }


      if (
        !newPassword ||
        newPassword.length <
          4
      ) {

        setErrorMsg(
          'New password must be at least 4 characters long.'
        );

        return;
      }


      if (
        newPassword !==
        confirmPassword
      ) {

        setErrorMsg(
          'New password and confirmation do not match.'
        );

        return;
      }


      const users =
        getStoredUsers();


      const targetUser =
        users.find(
          (user) =>
            user.email
              .toLowerCase() ===
            targetEmail
        );


      if (
        !targetUser
      ) {

        setErrorMsg(
          'No account found with this email address on this workstation.'
        );

        return;
      }


      /*
       * Admin credentials must never
       * be checked against localStorage.
       */
      if (
        targetUser.role ===
        'admin'
      ) {

        setErrorMsg(
          'Admin passwords are managed securely in the central admin database and cannot be changed from this local form.'
        );

        return;
      }


      const currentPassword =
        targetUser.password ||
        '';


      if (
        oldPassword !==
        currentPassword
      ) {

        setErrorMsg(
          'Old password is incorrect. Please verify your current password.'
        );

        return;
      }


      setIsSubmitting(
        true
      );


      try {

        targetUser.password =
          newPassword;


        targetUser.lastActive =
          new Date()
            .toISOString();


        saveStoredUsers(
          users
        );


        setStatusNotice(
          '✅ Password changed successfully on this workstation.'
        );


        setPassword(
          newPassword
        );

      } catch (
        err: any
      ) {

        setErrorMsg(
          `Failed to update password: ${err.message}`
        );

      } finally {

        setIsSubmitting(
          false
        );
      }
    };


  /* ========================================================================
     UI
  ======================================================================== */

  return (

    <div className="
      w-full
      max-w-lg
      mx-auto
      py-8
      px-4
    ">

      <div className="
        bg-white
        dark:bg-slate-900
        border
        border-slate-200
        dark:border-slate-800
        rounded-3xl
        p-6
        sm:p-8
        shadow-xl
        space-y-6
      ">


        {/* ===============================================================
            HEADER
        ================================================================ */}

        <div className="
          text-center
          space-y-2
        ">

          <div className="
            inline-flex
            items-center
            justify-center
            w-12
            h-12
            rounded-2xl
            bg-indigo-600
            text-white
            shadow-lg
            font-black
            text-xl
            mb-1
          ">
            WM
          </div>


          <h1 className="
            text-2xl
            font-black
            tracking-tight
            text-slate-900
            dark:text-white
          ">
            Employee WorkStation
          </h1>


          <p className="
            text-xs
            text-slate-500
            max-w-sm
            mx-auto
          ">
            Central employee time tracking,
            screenshot monitoring and secure
            administrator access.
          </p>

        </div>


        {/* ===============================================================
            MODE SWITCHER
        ================================================================ */}

        <div className="
          grid
          grid-cols-3
          gap-1.5
          bg-slate-100
          dark:bg-slate-800/80
          p-1
          rounded-xl
        ">

          <button
            type="button"
            onClick={() =>
              handleSwitchMode(
                'employee_login'
              )
            }
            className={`
              py-2
              text-xs
              font-bold
              rounded-lg
              transition
              cursor-pointer

              ${
                mode ===
                'employee_login'

                  ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-sm'

                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }
            `}
          >
            Staff Login
          </button>


          <button
            type="button"
            onClick={() =>
              handleSwitchMode(
                'employee_signup'
              )
            }
            className={`
              py-2
              text-xs
              font-bold
              rounded-lg
              transition
              cursor-pointer

              ${
                mode ===
                'employee_signup'

                  ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-sm'

                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }
            `}
          >
            New Staff Sign-Up
          </button>


          <button
            type="button"
            onClick={() =>
              handleSwitchMode(
                'admin_login'
              )
            }
            className={`
              py-2
              text-xs
              font-bold
              rounded-lg
              transition
              cursor-pointer

              ${
                mode ===
                'admin_login'

                  ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-sm'

                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }
            `}
          >
            Admin Portal
          </button>

        </div>


        {/* ===============================================================
            ERROR
        ================================================================ */}

        {errorMsg && (

          <div className="
            p-3
            bg-rose-50
            dark:bg-rose-950/60
            border
            border-rose-200
            dark:border-rose-900
            text-rose-800
            dark:text-rose-300
            text-xs
            rounded-xl
            flex
            items-start
            gap-2
          ">

            <AlertCircle className="
              w-4
              h-4
              shrink-0
              mt-0.5
            " />

            <span>
              {errorMsg}
            </span>

          </div>

        )}


        {/* ===============================================================
            STATUS
        ================================================================ */}

        {statusNotice && (

          <div className="
            p-3
            bg-indigo-50
            dark:bg-indigo-950/60
            border
            border-indigo-200
            dark:border-indigo-800
            text-indigo-800
            dark:text-indigo-300
            text-xs
            rounded-xl
            flex
            items-center
            gap-2
          ">

            {isSubmitting ? (

              <RefreshCw className="
                w-4
                h-4
                shrink-0
                animate-spin
                text-indigo-600
              " />

            ) : (

              <ShieldCheck className="
                w-4
                h-4
                shrink-0
                text-indigo-600
              " />

            )}


            <span>
              {statusNotice}
            </span>

          </div>

        )}


        {/* ===============================================================
            STAFF LOGIN
        ================================================================ */}

        {mode ===
          'employee_login' && (

          <form
            onSubmit={
              handleEmployeeLogin
            }
            className="
              space-y-4
            "
          >

            <div className="
              space-y-1.5
            ">

              <label className="
                text-xs
                font-bold
                text-slate-700
                dark:text-slate-300
              ">
                Staff Email Address
              </label>


              <div className="
                relative
              ">

                <input
                  id="employee-login-email"
                  type="email"
                  value={email}
                  onChange={(e) =>
                    setEmail(
                      e.target.value
                    )
                  }
                  placeholder="e.g. david.miller@company.com"
                  required
                  className="
                    w-full
                    text-sm
                    border
                    border-slate-300
                    dark:border-slate-700
                    bg-slate-50
                    dark:bg-slate-800
                    rounded-xl
                    px-3.5
                    py-2.5
                    text-slate-900
                    dark:text-white
                    focus:outline-none
                    focus:ring-2
                    focus:ring-indigo-500
                  "
                />


                <User className="
                  w-4
                  h-4
                  text-slate-400
                  absolute
                  right-3.5
                  top-3.5
                " />

              </div>

            </div>


            <div className="
              space-y-1.5
            ">

              <div className="
                flex
                items-center
                justify-between
              ">

                <label className="
                  text-xs
                  font-bold
                  text-slate-700
                  dark:text-slate-300
                ">
                  Password
                </label>


                <span className="
                  text-[11px]
                  text-slate-400
                ">
                  Required for access
                </span>

              </div>


              <div className="
                relative
              ">

                <input
                  id="employee-login-password"
                  type={
                    showPassword
                      ? 'text'
                      : 'password'
                  }
                  value={password}
                  onChange={(e) =>
                    setPassword(
                      e.target.value
                    )
                  }
                  placeholder="Enter your personal account password"
                  required
                  className="
                    w-full
                    text-sm
                    border
                    border-slate-300
                    dark:border-slate-700
                    bg-slate-50
                    dark:bg-slate-800
                    rounded-xl
                    px-3.5
                    py-2.5
                    text-slate-900
                    dark:text-white
                    focus:outline-none
                    focus:ring-2
                    focus:ring-indigo-500
                    pr-10
                  "
                />


                <button
                  type="button"
                  onClick={() =>
                    setShowPassword(
                      !showPassword
                    )
                  }
                  className="
                    absolute
                    right-3
                    top-3
                    text-slate-400
                    hover:text-slate-600
                    dark:hover:text-slate-200
                    cursor-pointer
                  "
                  tabIndex={-1}
                >

                  {showPassword

                    ? (
                      <EyeOff className="
                        w-4
                        h-4
                      " />
                    )

                    : (
                      <Eye className="
                        w-4
                        h-4
                      " />
                    )
                  }

                </button>

              </div>


              <div className="
                flex
                items-center
                justify-between
                pt-1
                text-[11px]
              ">

                <button
                  type="button"
                  onClick={() => {
                    setResetAccountType(
                      'employee'
                    );

                    handleSwitchMode(
                      'reset_password'
                    );
                  }}
                  className="
                    text-indigo-600
                    dark:text-indigo-400
                    hover:underline
                    font-medium
                    cursor-pointer
                  "
                >
                  Forgot / Reset password?
                </button>


                <button
                  type="button"
                  onClick={() =>
                    handleSwitchMode(
                      'change_password'
                    )
                  }
                  className="
                    text-slate-500
                    hover:text-slate-800
                    dark:hover:text-slate-200
                    font-medium
                    cursor-pointer
                  "
                >
                  Change password
                </button>

              </div>

            </div>


            <button
              type="submit"
              disabled={
                isSubmitting
              }
              className="
                w-full
                py-3
                bg-indigo-600
                hover:bg-indigo-500
                text-white
                text-xs
                font-bold
                rounded-xl
                transition
                shadow-md
                flex
                items-center
                justify-center
                gap-2
                cursor-pointer
                disabled:opacity-50
              "
            >

              {isSubmitting ? (

                <>
                  <RefreshCw className="
                    w-4
                    h-4
                    animate-spin
                  " />

                  <span>
                    Logging in...
                  </span>
                </>

              ) : (

                <>
                  <span>
                    Log In & Start Tracking
                  </span>

                  <ArrowRight className="
                    w-4
                    h-4
                  " />
                </>

              )}

            </button>


            <div className="
              text-center
              pt-2
            ">

              <button
                type="button"
                onClick={() =>
                  handleSwitchMode(
                    'employee_signup'
                  )
                }
                className="
                  text-xs
                  text-indigo-600
                  dark:text-indigo-400
                  hover:underline
                  cursor-pointer
                "
              >
                New employee? Create your account →
              </button>

            </div>

          </form>

        )}


        {/* ===============================================================
            STAFF SIGNUP
        ================================================================ */}

        {mode ===
          'employee_signup' && (

          signupWaiting ? (

            <div className="
              space-y-4
            ">

              <div className="
                bg-amber-50
                dark:bg-amber-950/40
                border
                border-amber-200
                dark:border-amber-800
                p-5
                rounded-2xl
                text-center
                space-y-3
              ">

                <Clock className="
                  w-9
                  h-9
                  mx-auto
                  text-amber-600
                " />


                <div>

                  <h3 className="
                    text-base
                    font-bold
                    text-amber-950
                    dark:text-amber-200
                  ">
                    Waiting for Admin Approval
                  </h3>


                  <p className="
                    text-xs
                    text-amber-800
                    dark:text-amber-300
                    mt-2
                    leading-relaxed
                  ">
                    Your signup request has been
                    sent successfully. Your account
                    is not active yet. After approval,
                    you can log in using the same
                    email and password.
                  </p>

                </div>


                <div className="
                  text-xs
                  bg-white/70
                  dark:bg-slate-900/60
                  border
                  border-amber-200
                  dark:border-amber-800
                  rounded-xl
                  p-3
                ">

                  <div className="
                    font-semibold
                    text-slate-800
                    dark:text-slate-200
                  ">
                    {
                      `${firstName} ${lastName}`
                        .trim() ||
                      'Employee'
                    }
                  </div>

                  <div className="
                    text-slate-500
                  ">
                    {email}
                  </div>

                </div>

              </div>


              <button
                type="button"
                onClick={() =>
                  handleSwitchMode(
                    'employee_login'
                  )
                }
                className="
                  w-full
                  py-3
                  bg-indigo-600
                  hover:bg-indigo-500
                  text-white
                  text-xs
                  font-bold
                  rounded-xl
                  transition
                  shadow-md
                  cursor-pointer
                "
              >
                Back to Staff Login
              </button>

            </div>

          ) : (

            <form
              onSubmit={
                handleDirectEmployeeSignup
              }
              className="
                space-y-4
              "
            >

              <div className="
                bg-emerald-50
                dark:bg-emerald-950/40
                border
                border-emerald-200
                dark:border-emerald-800
                p-3
                rounded-xl
                text-emerald-900
                dark:text-emerald-200
                text-xs
                flex
                items-start
                gap-2
              ">

                <Sparkles className="
                  w-4
                  h-4
                  text-emerald-600
                  shrink-0
                  mt-0.5
                " />

                <div>
                  <strong>
                    Approval Required:
                  </strong>{' '}
                  Submit your details to the
                  administrator. Your account becomes
                  active only after approval.
                </div>

              </div>


              <div className="
                grid
                grid-cols-1
                sm:grid-cols-2
                gap-3
              ">

                <div className="
                  space-y-1.5
                ">

                  <label className="
                    text-xs
                    font-bold
                    text-slate-700
                    dark:text-slate-300
                  ">
                    First Name
                  </label>


                  <input
                    id="signup-first-name-input"
                    type="text"
                    value={
                      firstName
                    }
                    onChange={(e) =>
                      setFirstName(
                        e.target.value
                      )
                    }
                    placeholder="e.g. David"
                    required
                    className="
                      w-full
                      text-sm
                      border
                      border-slate-300
                      dark:border-slate-700
                      bg-slate-50
                      dark:bg-slate-800
                      rounded-xl
                      px-3.5
                      py-2.5
                      text-slate-900
                      dark:text-white
                      focus:outline-none
                      focus:ring-2
                      focus:ring-indigo-500
                    "
                  />

                </div>


                <div className="
                  space-y-1.5
                ">

                  <label className="
                    text-xs
                    font-bold
                    text-slate-700
                    dark:text-slate-300
                  ">
                    Last Name
                  </label>


                  <input
                    id="signup-last-name-input"
                    type="text"
                    value={
                      lastName
                    }
                    onChange={(e) =>
                      setLastName(
                        e.target.value
                      )
                    }
                    placeholder="e.g. Miller"
                    required
                    className="
                      w-full
                      text-sm
                      border
                      border-slate-300
                      dark:border-slate-700
                      bg-slate-50
                      dark:bg-slate-800
                      rounded-xl
                      px-3.5
                      py-2.5
                      text-slate-900
                      dark:text-white
                      focus:outline-none
                      focus:ring-2
                      focus:ring-indigo-500
                    "
                  />

                </div>

              </div>


              <div className="
                space-y-1.5
              ">

                <label className="
                  text-xs
                  font-bold
                  text-slate-700
                  dark:text-slate-300
                ">
                  Email Address
                </label>


                <input
                  id="signup-email-input"
                  type="email"
                  value={email}
                  onChange={(e) =>
                    setEmail(
                      e.target.value
                    )
                  }
                  placeholder="e.g. david.miller@company.com"
                  required
                  className="
                    w-full
                    text-sm
                    border
                    border-slate-300
                    dark:border-slate-700
                    bg-slate-50
                    dark:bg-slate-800
                    rounded-xl
                    px-3.5
                    py-2.5
                    text-slate-900
                    dark:text-white
                    focus:outline-none
                    focus:ring-2
                    focus:ring-indigo-500
                  "
                />

              </div>


              <div className="
                space-y-1.5
              ">

                <label className="
                  text-xs
                  font-bold
                  text-slate-700
                  dark:text-slate-300
                ">
                  Create Account Password
                </label>


                <div className="
                  relative
                ">

                  <input
                    id="signup-password-input"
                    type={
                      showPassword
                        ? 'text'
                        : 'password'
                    }
                    value={
                      password
                    }
                    onChange={(e) =>
                      setPassword(
                        e.target.value
                      )
                    }
                    placeholder="Minimum 4 characters"
                    required
                    minLength={4}
                    className="
                      w-full
                      text-sm
                      border
                      border-slate-300
                      dark:border-slate-700
                      bg-slate-50
                      dark:bg-slate-800
                      rounded-xl
                      px-3.5
                      py-2.5
                      text-slate-900
                      dark:text-white
                      focus:outline-none
                      focus:ring-2
                      focus:ring-indigo-500
                      pr-10
                    "
                  />


                  <button
                    type="button"
                    onClick={() =>
                      setShowPassword(
                        !showPassword
                      )
                    }
                    className="
                      absolute
                      right-3
                      top-3
                      text-slate-400
                      cursor-pointer
                    "
                    tabIndex={-1}
                  >

                    {showPassword

                      ? (
                        <EyeOff className="
                          w-4
                          h-4
                        " />
                      )

                      : (
                        <Eye className="
                          w-4
                          h-4
                        " />
                      )
                    }

                  </button>

                </div>

              </div>


              <div className="
                space-y-1.5
              ">

                <label className="
                  text-xs
                  font-bold
                  text-slate-700
                  dark:text-slate-300
                ">
                  Confirm Password
                </label>


                <input
                  id="signup-confirm-password-input"
                  type={
                    showPassword
                      ? 'text'
                      : 'password'
                  }
                  value={
                    confirmPassword
                  }
                  onChange={(e) =>
                    setConfirmPassword(
                      e.target.value
                    )
                  }
                  placeholder="Re-enter your password"
                  required
                  className="
                    w-full
                    text-sm
                    border
                    border-slate-300
                    dark:border-slate-700
                    bg-slate-50
                    dark:bg-slate-800
                    rounded-xl
                    px-3.5
                    py-2.5
                    text-slate-900
                    dark:text-white
                    focus:outline-none
                    focus:ring-2
                    focus:ring-indigo-500
                  "
                />

              </div>


              <button
                type="submit"
                disabled={
                  isSubmitting
                }
                className="
                  w-full
                  py-3
                  bg-emerald-600
                  hover:bg-emerald-500
                  text-white
                  text-xs
                  font-bold
                  rounded-xl
                  transition
                  shadow-md
                  flex
                  items-center
                  justify-center
                  gap-2
                  cursor-pointer
                  disabled:opacity-50
                "
              >

                {isSubmitting ? (

                  <>
                    <RefreshCw className="
                      w-4
                      h-4
                      animate-spin
                    " />

                    <span>
                      Sending Request...
                    </span>
                  </>

                ) : (

                  <>
                    <FolderPlus className="
                      w-4
                      h-4
                    " />

                    <span>
                      Submit Sign-Up Request
                    </span>
                  </>

                )}

              </button>


              <div className="
                text-center
                pt-2
              ">

                <button
                  type="button"
                  onClick={() =>
                    handleSwitchMode(
                      'employee_login'
                    )
                  }
                  className="
                    text-xs
                    text-slate-500
                    hover:text-slate-700
                    dark:hover:text-slate-300
                    cursor-pointer
                  "
                >
                  Already have an account? Sign in here →
                </button>

              </div>

            </form>

          )

        )}


        {/* ===============================================================
            ADMIN LOGIN
        ================================================================ */}

        {mode ===
          'admin_login' && (

          <form
            onSubmit={
              handleAdminLogin
            }
            className="
              space-y-4
            "
          >

            <div className="
              bg-indigo-50
              dark:bg-indigo-950/40
              border
              border-indigo-200
              dark:border-indigo-800
              p-3.5
              rounded-xl
              text-indigo-900
              dark:text-indigo-200
              text-xs
              space-y-1
            ">

              <div className="
                font-bold
                flex
                items-center
                gap-1.5
              ">

                <ShieldCheck className="
                  w-4
                  h-4
                  text-indigo-600
                " />

                <span>
                  Secure Administrator Portal
                </span>

              </div>


              <p className="
                text-slate-600
                dark:text-slate-300
                text-[11px]
              ">
                Use an authorized administrator
                account to access central monitoring
                and capture controls.
              </p>

            </div>


            <div className="
              space-y-1.5
            ">

              <label className="
                text-xs
                font-bold
                text-slate-700
                dark:text-slate-300
              ">
                Admin Email Address
              </label>


              <input
                id="admin-login-email"
                type="email"
                value={
                  email
                }
                onChange={(e) =>
                  setEmail(
                    e.target.value
                  )
                }
                placeholder="Enter admin email"
                autoComplete="username"
                required
                className="
                  w-full
                  text-sm
                  border
                  border-slate-300
                  dark:border-slate-700
                  bg-slate-50
                  dark:bg-slate-800
                  rounded-xl
                  px-3.5
                  py-2.5
                  text-slate-900
                  dark:text-white
                  font-mono
                  focus:outline-none
                  focus:ring-2
                  focus:ring-indigo-500
                "
              />

            </div>


            <div className="
              space-y-1.5
            ">

              <label className="
                text-xs
                font-bold
                text-slate-700
                dark:text-slate-300
              ">
                Admin Password
              </label>


              <div className="
                relative
              ">

                <input
                  id="admin-login-password"
                  type={
                    showPassword
                      ? 'text'
                      : 'password'
                  }
                  value={
                    adminPassword
                  }
                  onChange={(e) =>
                    setAdminPassword(
                      e.target.value
                    )
                  }
                  placeholder="Enter admin password"
                  autoComplete="current-password"
                  required
                  className="
                    w-full
                    text-sm
                    border
                    border-slate-300
                    dark:border-slate-700
                    bg-slate-50
                    dark:bg-slate-800
                    rounded-xl
                    px-3.5
                    py-2.5
                    text-slate-900
                    dark:text-white
                    focus:outline-none
                    focus:ring-2
                    focus:ring-indigo-500
                    pr-10
                  "
                />


                <button
                  type="button"
                  onClick={() =>
                    setShowPassword(
                      !showPassword
                    )
                  }
                  className="
                    absolute
                    right-3
                    top-3
                    text-slate-400
                    hover:text-slate-600
                    dark:hover:text-slate-200
                    cursor-pointer
                  "
                  tabIndex={-1}
                >

                  {showPassword

                    ? (
                      <EyeOff className="
                        w-4
                        h-4
                      " />
                    )

                    : (
                      <Eye className="
                        w-4
                        h-4
                      " />
                    )
                  }

                </button>

              </div>

            </div>


            <div className="
              flex
              justify-end
              text-[11px]
            ">

              <button
                type="button"
                onClick={() => {
                  setResetAccountType(
                    'admin'
                  );

                  handleSwitchMode(
                    'reset_password'
                  );
                }}
                className="
                  text-indigo-600
                  dark:text-indigo-400
                  hover:underline
                  font-medium
                  cursor-pointer
                "
              >
                Forgot / Reset password?
              </button>

            </div>

            <button
              type="submit"
              disabled={
                isSubmitting
              }
              className="
                w-full
                py-3
                bg-indigo-600
                hover:bg-indigo-500
                text-white
                text-xs
                font-bold
                rounded-xl
                transition
                shadow-md
                flex
                items-center
                justify-center
                gap-2
                cursor-pointer
                disabled:opacity-50
              "
            >

              {isSubmitting ? (

                <>
                  <RefreshCw className="
                    w-4
                    h-4
                    animate-spin
                  " />

                  <span>
                    Signing in...
                  </span>
                </>

              ) : (

                <>
                  <ShieldCheck className="
                    w-4
                    h-4
                  " />

                  <span>
                    Enter Admin Dashboard
                  </span>
                </>

              )}

            </button>

          </form>

        )}


        {/* ===============================================================
            RESET PASSWORD
        ================================================================ */}

        {mode ===
          'reset_password' && (

          <form
            onSubmit={
              handleResetPassword
            }
            className="
              space-y-4
            "
          >

            <div className="
              bg-indigo-50
              dark:bg-indigo-950/40
              border
              border-indigo-200
              dark:border-indigo-800
              p-3.5
              rounded-xl
              text-xs
              space-y-1
            ">

              <div className="
                font-bold
                flex
                items-center
                gap-1.5
                text-sm
                text-slate-900
                dark:text-white
              ">

                <KeyRound className="
                  w-4
                  h-4
                  text-indigo-600
                " />

                <span>
                  Forgot Password?
                </span>

              </div>

              <p className="
                text-slate-600
                dark:text-slate-300
                text-[11px]
              ">
                Enter your registered email
                address. We will send you a
                secure password reset link.
              </p>

            </div>


            <div className="
              space-y-1.5
            ">

              <label className="
                text-xs
                font-bold
                text-slate-700
                dark:text-slate-300
              ">
                Account Type
              </label>

              <div className="
                grid
                grid-cols-2
                gap-2
              ">

                <button
                  type="button"
                  onClick={() =>
                    setResetAccountType(
                      'employee'
                    )
                  }
                  className={`
                    py-2.5
                    text-xs
                    font-bold
                    rounded-xl
                    border
                    cursor-pointer
                    transition
                    ${
                      resetAccountType ===
                      'employee'
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                    }
                  `}
                >
                  Employee
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setResetAccountType(
                      'admin'
                    )
                  }
                  className={`
                    py-2.5
                    text-xs
                    font-bold
                    rounded-xl
                    border
                    cursor-pointer
                    transition
                    ${
                      resetAccountType ===
                      'admin'
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                    }
                  `}
                >
                  Admin
                </button>

              </div>

            </div>


            <div className="
              space-y-1.5
            ">

              <label className="
                text-xs
                font-bold
                text-slate-700
                dark:text-slate-300
              ">
                {resetAccountType ===
                'admin'
                  ? 'Admin Email Address'
                  : 'Registered Email Address'}
              </label>

              <input
                id="reset-email"
                type="email"
                value={email}
                onChange={(e) =>
                  setEmail(
                    e.target.value
                  )
                }
                placeholder="e.g. david.miller@company.com"
                required
                className="
                  w-full
                  text-sm
                  border
                  border-slate-300
                  dark:border-slate-700
                  bg-slate-50
                  dark:bg-slate-800
                  rounded-xl
                  px-3.5
                  py-2.5
                  text-slate-900
                  dark:text-white
                  focus:outline-none
                  focus:ring-2
                  focus:ring-indigo-500
"
              />

            </div>


            <button
              type="submit"
              disabled={
                isSubmitting
              }
              className="
                w-full
                py-3
                bg-indigo-600
                hover:bg-indigo-500
                disabled:opacity-60
                disabled:cursor-not-allowed
                text-white
                text-xs
                font-bold
                rounded-xl
                transition
                shadow-md
                cursor-pointer
              "
            >
              {isSubmitting
                ? 'Sending...'
                : 'Send Reset Link'}
            </button>


            <button
              type="button"
              onClick={() =>
                handleSwitchMode(
                  resetAccountType ===
                    'admin'
                    ? 'admin_login'
                    : 'employee_login'
                )
              }
              className="
                w-full
                text-xs
                text-slate-500
                hover:text-slate-700
                dark:hover:text-slate-300
                cursor-pointer
              "
            >
              ← Back to Login
            </button>

          </form>

        )}


        {/* ===============================================================
            SET NEW PASSWORD (opened from the email link)
        ================================================================ */}

        {mode ===
          'reset_confirm' && (

          <form
            onSubmit={
              handleConfirmReset
            }
            className="
              space-y-4
            "
          >

            <div className="
              bg-indigo-50
              dark:bg-indigo-950/40
              border
              border-indigo-200
              dark:border-indigo-800
              p-3.5
              rounded-xl
              text-xs
              space-y-1
            ">

              <div className="
                font-bold
                flex
                items-center
                gap-1.5
                text-sm
                text-slate-900
                dark:text-white
              ">

                <KeyRound className="
                  w-4
                  h-4
                  text-indigo-600
                " />

                <span>
                  Set New Password
                </span>

              </div>

              <p className="
                text-slate-600
                dark:text-slate-300
                text-[11px]
              ">
                Choose a new password for your
                account (minimum 6 characters).
              </p>

            </div>


            <div className="
              space-y-1.5
            ">

              <label className="
                text-xs
                font-bold
                text-slate-700
                dark:text-slate-300
              ">
                New Password
              </label>

              <div className="
                relative
              ">

                <input
                  id="reset-new-password"
                  type={
                    showPassword
                      ? 'text'
                      : 'password'
                  }
                  value={newPassword}
                  onChange={(e) =>
                    setNewPassword(
                      e.target.value
                    )
                  }
                  placeholder="Enter new password"
                  required
                  className="
                  w-full
                  text-sm
                  border
                  border-slate-300
                  dark:border-slate-700
                  bg-slate-50
                  dark:bg-slate-800
                  rounded-xl
                  px-3.5
                  py-2.5
                  text-slate-900
                  dark:text-white
                  focus:outline-none
                  focus:ring-2
                  focus:ring-indigo-500
"
                />

                <button
                  type="button"
                  onClick={() =>
                    setShowPassword(
                      !showPassword
                    )
                  }
                  className="
                    absolute
                    right-3.5
                    top-3
                    text-slate-400
                    cursor-pointer
                  "
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>

              </div>

            </div>


            <div className="
              space-y-1.5
            ">

              <label className="
                text-xs
                font-bold
                text-slate-700
                dark:text-slate-300
              ">
                Confirm New Password
              </label>

              <input
                id="reset-confirm-password"
                type={
                  showPassword
                    ? 'text'
                    : 'password'
                }
                value={confirmPassword}
                onChange={(e) =>
                  setConfirmPassword(
                    e.target.value
                  )
                }
                placeholder="Re-enter new password"
                required
                className="
                  w-full
                  text-sm
                  border
                  border-slate-300
                  dark:border-slate-700
                  bg-slate-50
                  dark:bg-slate-800
                  rounded-xl
                  px-3.5
                  py-2.5
                  text-slate-900
                  dark:text-white
                  focus:outline-none
                  focus:ring-2
                  focus:ring-indigo-500
"
              />

            </div>


            <button
              type="submit"
              disabled={
                isSubmitting
              }
              className="
                w-full
                py-3
                bg-indigo-600
                hover:bg-indigo-500
                disabled:opacity-60
                disabled:cursor-not-allowed
                text-white
                text-xs
                font-bold
                rounded-xl
                transition
                shadow-md
                cursor-pointer
              "
            >
              {isSubmitting
                ? 'Updating...'
                : 'Update Password'}
            </button>


            <button
              type="button"
              onClick={() =>
                handleSwitchMode(
                  'reset_password'
                )
              }
              className="
                w-full
                text-xs
                text-slate-500
                hover:text-slate-700
                dark:hover:text-slate-300
                cursor-pointer
              "
            >
              Request a new reset link
            </button>

          </form>

        )}



        {/* ===============================================================
            CHANGE EMPLOYEE PASSWORD
        ================================================================ */}

        {mode ===
          'change_password' && (

          <form
            onSubmit={
              handleChangePassword
            }
            className="
              space-y-4
            "
          >

            <div className="
              bg-indigo-50
              dark:bg-indigo-950/40
              border
              border-indigo-200
              dark:border-indigo-800
              p-3.5
              rounded-xl
              text-indigo-900
              dark:text-indigo-200
              text-xs
              space-y-1
            ">

              <div className="
                font-bold
                flex
                items-center
                gap-1.5
              ">

                <KeyRound className="
                  w-4
                  h-4
                  text-indigo-600
                " />

                <span>
                  Change Your Password
                </span>

              </div>


              <p className="
                text-slate-600
                dark:text-slate-300
                text-[11px]
              ">
                This form is for employee
                workstation accounts only.
                Administrator passwords are
                managed securely by the central
                admin system.
              </p>

            </div>


            <div className="
              space-y-1.5
            ">

              <label className="
                text-xs
                font-bold
                text-slate-700
                dark:text-slate-300
              ">
                Account Email Address
              </label>


              <input
                id="change-password-email"
                type="email"
                value={
                  email
                }
                onChange={(e) =>
                  setEmail(
                    e.target.value
                  )
                }
                placeholder="e.g. employee@company.com"
                required
                className="
                  w-full
                  text-sm
                  border
                  border-slate-300
                  dark:border-slate-700
                  bg-slate-50
                  dark:bg-slate-800
                  rounded-xl
                  px-3.5
                  py-2.5
                  text-slate-900
                  dark:text-white
                  focus:outline-none
                  focus:ring-2
                  focus:ring-indigo-500
                "
              />

            </div>


            <div className="
              space-y-1.5
            ">

              <label className="
                text-xs
                font-bold
                text-slate-700
                dark:text-slate-300
              ">
                Current Password
              </label>


              <input
                id="change-password-old"
                type={
                  showPassword
                    ? 'text'
                    : 'password'
                }
                value={
                  oldPassword
                }
                onChange={(e) =>
                  setOldPassword(
                    e.target.value
                  )
                }
                placeholder="Enter your current password"
                required
                className="
                  w-full
                  text-sm
                  border
                  border-slate-300
                  dark:border-slate-700
                  bg-slate-50
                  dark:bg-slate-800
                  rounded-xl
                  px-3.5
                  py-2.5
                  text-slate-900
                  dark:text-white
                  focus:outline-none
                  focus:ring-2
                  focus:ring-indigo-500
                "
              />

            </div>


            <div className="
              space-y-1.5
            ">

              <label className="
                text-xs
                font-bold
                text-slate-700
                dark:text-slate-300
              ">
                New Password
              </label>


              <input
                id="change-password-new"
                type={
                  showPassword
                    ? 'text'
                    : 'password'
                }
                value={
                  newPassword
                }
                onChange={(e) =>
                  setNewPassword(
                    e.target.value
                  )
                }
                placeholder="Minimum 4 characters"
                required
                minLength={4}
                className="
                  w-full
                  text-sm
                  border
                  border-slate-300
                  dark:border-slate-700
                  bg-slate-50
                  dark:bg-slate-800
                  rounded-xl
                  px-3.5
                  py-2.5
                  text-slate-900
                  dark:text-white
                  focus:outline-none
                  focus:ring-2
                  focus:ring-indigo-500
                "
              />

            </div>


            <div className="
              space-y-1.5
            ">

              <label className="
                text-xs
                font-bold
                text-slate-700
                dark:text-slate-300
              ">
                Confirm New Password
              </label>


              <input
                id="change-password-confirm"
                type={
                  showPassword
                    ? 'text'
                    : 'password'
                }
                value={
                  confirmPassword
                }
                onChange={(e) =>
                  setConfirmPassword(
                    e.target.value
                  )
                }
                placeholder="Re-enter your new password"
                required
                className="
                  w-full
                  text-sm
                  border
                  border-slate-300
                  dark:border-slate-700
                  bg-slate-50
                  dark:bg-slate-800
                  rounded-xl
                  px-3.5
                  py-2.5
                  text-slate-900
                  dark:text-white
                  focus:outline-none
                  focus:ring-2
                  focus:ring-indigo-500
                "
              />

            </div>


            <button
              type="submit"
              disabled={
                isSubmitting
              }
              className="
                w-full
                py-3
                bg-indigo-600
                hover:bg-indigo-500
                text-white
                text-xs
                font-bold
                rounded-xl
                transition
                shadow-md
                flex
                items-center
                justify-center
                gap-2
                cursor-pointer
                disabled:opacity-50
              "
            >

              {isSubmitting ? (

                <>
                  <RefreshCw className="
                    w-4
                    h-4
                    animate-spin
                  " />

                  <span>
                    Updating Password...
                  </span>
                </>

              ) : (

                <>
                  <KeyRound className="
                    w-4
                    h-4
                  " />

                  <span>
                    Update Password
                  </span>
                </>

              )}

            </button>


            <div className="
              flex
              items-center
              justify-between
              pt-2
            ">

              <button
                type="button"
                onClick={() =>
                  handleSwitchMode(
                    'employee_login'
                  )
                }
                className="
                  text-xs
                  text-slate-500
                  hover:text-slate-700
                  dark:hover:text-slate-300
                  cursor-pointer
                "
              >
                ← Back to Staff Login
              </button>


              <button
                type="button"
                onClick={() =>
                  handleSwitchMode(
                    'reset_password'
                  )
                }
                className="
                  text-xs
                  text-amber-600
                  dark:text-amber-400
                  hover:underline
                  cursor-pointer
                "
              >
                Forgot old password? Request reset →
              </button>

            </div>

          </form>

        )}

      </div>

    </div>

  );
};