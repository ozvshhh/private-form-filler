// Node에서 브라우저용 HWPX 코드를 돌리기 위한 DOMParser/XMLSerializer
import { DOMParser, XMLSerializer } from '@xmldom/xmldom';
const g = globalThis as unknown as Record<string, unknown>;
g.DOMParser = DOMParser;
g.XMLSerializer = XMLSerializer;
