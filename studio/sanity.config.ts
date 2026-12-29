import { defineConfig } from "sanity";
import { structureTool } from "sanity/structure";
import { flavor, host, popUp, siteSettings } from "./schema";

const settingsActions = new Set(["publish", "discardChanges", "restore"]);

export default defineConfig({
  title: "Yumi's Desserts",
  projectId: "1r66ed8s",
  dataset: "production",
  plugins: [
    structureTool({
      structure: (S) =>
        S.list()
          .title("Content")
          .items([
            S.documentTypeListItem(popUp.name).title("Pop-ups"),
            S.documentTypeListItem(flavor.name).title("Flavors"),
            S.documentTypeListItem(host.name).title("Hosts"),
            S.listItem()
              .title("Site settings")
              .id(siteSettings.name)
              .child(S.document().schemaType(siteSettings.name).documentId(siteSettings.name)),
          ]),
    }),
  ],
  schema: { types: [popUp, flavor, host, siteSettings] },
  document: {
    actions: (actions, { schemaType }) =>
      schemaType === siteSettings.name
        ? actions.filter(({ action }) => action && settingsActions.has(action))
        : actions,
    newDocumentOptions: (options) =>
      options.filter(({ templateId }) => templateId !== siteSettings.name),
  },
});
