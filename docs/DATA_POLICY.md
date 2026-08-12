# LeadSphere data and export policy

Last reviewed: 2026-08-12

This document describes product safeguards, not legal advice. Provider terms can change and must be reviewed again before enabling a new provider or materially changing an export workflow.

## OpenStreetMap development provider

Business discovery fields in OSM mode originate from OpenStreetMap contributors and are made available under the Open Database Licence (ODbL). OpenStreetMap requires attribution when its data is used or distributed. LeadSphere therefore:

- identifies each exported record's source as `OpenStreetMap`;
- adds a `Data licence` worksheet to every XLSX file;
- includes `Data © OpenStreetMap contributors, available under the ODbL` and a link to the OpenStreetMap copyright page;
- retains map attribution in Leaflet;
- keeps user-created CRM notes and statuses logically separate from provider snapshots.

Official references:

- https://osmfoundation.org/wiki/Licence
- https://osmfoundation.org/wiki/Licence/Attribution_Guidelines
- https://www.openstreetmap.org/copyright

An XLSX containing a substantial OSM extraction may carry obligations beyond visible attribution, including ODbL share-alike requirements depending on how it is used or redistributed. Operators are responsible for assessing their distribution workflow.

## Google Places optional provider

Google mode remains optional and disabled in the current OSM development workflow. Google's current Places policies restrict caching/storing Places content beyond stated exceptions, while Place IDs are specifically exempt from the general caching restriction. Google Maps Platform terms also restrict exporting or extracting Google Maps Content for use outside the services, and Places content must not be used with a non-Google map.

For that reason, `ExportPolicyService` currently rejects XLSX export of Google-derived business fields. This is a deliberate fail-closed control. Enabling Google credentials does not automatically enable Google content export. A new policy and legal/terms review must be completed first.

Official references:

- https://developers.google.com/maps/documentation/places/web-service/policies
- https://developers.google.com/maps/documentation/places/web-service/place-id
- https://cloud.google.com/maps-platform/terms
- https://cloud.google.com/maps-platform/terms/maps-service-terms

## Application-owned data

The following data is created by LeadSphere users and stored in MongoDB independently from transient provider snapshots:

- pipeline status;
- notes and tags;
- assigned person;
- follow-up date;
- priority;
- estimated value.

Every CRM, search, and export query includes the authenticated user's identifier. Cross-user identifiers return a non-enumerating 404 response.

## Export retention

Completed XLSX files are stored temporarily with their owner and expiry metadata. The default retention is controlled by `EXPORT_FILE_TTL_HOURS`; MongoDB's TTL index removes expired records asynchronously. Download also checks expiry immediately, so a file cannot be downloaded during the TTL cleanup delay.

XLSX files are limited to 100 businesses per export. Export errors are recorded in export history without exposing internal stack traces.
