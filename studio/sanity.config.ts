import { defineConfig } from "sanity";
import { structureTool } from "sanity/structure";
import { flavor, host, popUp, siteSettings } from "./schema";
import { richText, textDocuments } from "./text-pages";

const singletons = [...textDocuments, siteSettings];
const singletonNames = new Set<string>(singletons.map(({ name }) => name));
const singletonActions = new Set(["publish", "discardChanges", "restore"]);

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
            ...singletons.map(({ name, title = name }) =>
              S.listItem()
                .title(title)
                .id(name)
                .child(S.document().schemaType(name).documentId(name)),
            ),
          ]),
    }),
  ],
  schema: { types: [popUp, flavor, host, richText, ...singletons] },
  document: {
    actions: (actions, { schemaType }) =>
      singletonNames.has(schemaType)
        ? actions.filter(({ action }) => action && singletonActions.has(action))
        : actions,
    newDocumentOptions: (options) =>
      options.filter(({ templateId }) => !singletonNames.has(templateId)),
  },
});
