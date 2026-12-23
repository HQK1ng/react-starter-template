import { handleApiRequest, type AdminEnv } from "../../worker/index";

interface PagesEventContext {
	request: Request;
	env: AdminEnv;
}

export function onRequest({ request, env }: PagesEventContext): Promise<Response> {
	return handleApiRequest(request, env);
}
