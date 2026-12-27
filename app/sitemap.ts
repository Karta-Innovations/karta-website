import type { MetadataRoute } from "next";
import { NOTES } from "@/lib/content/notes";
import { ROLES } from "@/lib/content/roles";
import { SITE } from "@/lib/site";

/** Every page worth finding. Dates are given only where the content carries a real one. */
export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ["", "/skyanchor", "/tenere", "/careers", "/field-notes", "/engage"].map((path) => ({
    url: `${SITE.url}${path}`,
  }));
  const notes = NOTES.map((note) => ({ url: `${SITE.url}/field-notes/${note.slug}`, lastModified: note.date }));
  const roles = ROLES.filter((role) => role.status === "open").map((role) => ({
    url: `${SITE.url}/careers/${role.slug}`,
    lastModified: role.postedAt,
  }));
  return [...pages, ...notes, ...roles];
}
