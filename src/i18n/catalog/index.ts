/**
 * English catalog: pt-BR source string → English. Split by area so files stay
 * small; keys must be unique across files (checked by the catalog test).
 */
import admin from "./en-admin";
import auth from "./en-auth";
import common from "./en-common";
import course from "./en-course";
import dashboard from "./en-dashboard";
import demo from "./en-demo";
import server from "./en-server";
import student from "./en-student";
import tutor from "./en-tutor";

export const catalogParts = { admin, auth, common, course, dashboard, demo, server, student, tutor };
export const en: Record<string, string> = Object.assign({}, ...Object.values(catalogParts));
