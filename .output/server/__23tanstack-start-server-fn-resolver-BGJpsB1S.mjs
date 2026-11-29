//#region node_modules/.nitro/vite/services/ssr/assets/__23tanstack-start-server-fn-resolver-BGJpsB1S.js
var manifest = {
  "20109de063d324394dd6f31045efac96e9e9795d92c378890e9bca1a0c530f81": {
    functionName: "aiInterruptCheck_createServerFn_handler",
    importer: () => import("./_ssr/interview.functions-CyKakDEE.mjs"),
  },
  "325c253c01514fd937c56db012b2e0d8964e2f5f7deba8718a61724a18453988": {
    functionName: "aiFeedback_createServerFn_handler",
    importer: () => import("./_ssr/interview.functions-CyKakDEE.mjs"),
  },
  "876940f2e686f22dec26f96d4bd2ba098e2f6522ff6060d5c90e92e02656798c": {
    functionName: "aiFollowUp_createServerFn_handler",
    importer: () => import("./_ssr/interview.functions-CyKakDEE.mjs"),
  },
  c55bb6ae03a64347b826e8527cab8b437cc96397df2d70c9725eeaa54c629c17: {
    functionName: "aiQuestions_createServerFn_handler",
    importer: () => import("./_ssr/interview.functions-CyKakDEE.mjs"),
  },
  eeeb59c29654e4a0d12cf2827b738381146f98e626af7ec47883a437874b0ae4: {
    functionName: "interviewerVoice_createServerFn_handler",
    importer: () => import("./_ssr/interview.functions-CyKakDEE.mjs"),
  },
};
async function getServerFnById(id, access) {
  const serverFnInfo = manifest[id];
  if (!serverFnInfo)
    throw new Error("Server function info not found for " + id);
  const fnModule = (serverFnInfo.module ??= await serverFnInfo.importer());
  if (!fnModule)
    throw new Error("Server function module not resolved for " + id);
  const action = fnModule[serverFnInfo.functionName];
  if (!action)
    throw new Error(
      "Server function module export not resolved for serverFn ID: " + id,
    );
  return action;
}
//#endregion
export { getServerFnById as t };
