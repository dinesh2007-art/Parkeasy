import { useEffect } from 'react';

const SITE_NAME = 'ParkEasy';

function setMetaTag(attrName, attrValue, content) {
  let tag = document.querySelector(`meta[${attrName}="${attrValue}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attrName, attrValue);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

/**
 * Update document title and meta/OG descriptions for the active route.
 */
export function useDocumentMeta({ title, description }) {
  useEffect(() => {
    const fullTitle = title ? `${title} | ${SITE_NAME}` : `${SITE_NAME} — Urban Bay Network`;
    document.title = fullTitle;

    if (description) {
      setMetaTag('name', 'description', description);
      setMetaTag('property', 'og:title', fullTitle);
      setMetaTag('property', 'og:description', description);
      setMetaTag('name', 'twitter:title', fullTitle);
      setMetaTag('name', 'twitter:description', description);
    }
  }, [title, description]);
}
