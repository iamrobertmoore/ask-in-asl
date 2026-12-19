import type {
	IDataObject,
	IExecuteFunctions,
	ILoadOptionsFunctions,
	INodeExecutionData,
	INodePropertyOptions,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';
import { NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

import { description } from './descriptions';
import { toNodeError } from './errors';
import * as ops from './operations';
import { SignSpeakApiError, signSpeakRequest } from './transport';
import type { ListResponse } from './types';

type Handler = (ctx: IExecuteFunctions, i: number) => Promise<INodeExecutionData[]>;

const HANDLERS: Record<string, Handler> = {
	'signTranslation.translate': ops.translate,
	'signTranslation.get': ops.getTranslation,
	'signTranslation.list': ops.listTranslations,
	'signTranslation.cancel': ops.cancelTranslation,
	'signGeneration.generate': ops.generate,
	'signGeneration.get': ops.getGeneration,
	'file.upload': ops.uploadFile,
	'file.get': ops.getFile,
	'file.delete': ops.deleteFile,
	'feedback.send': ops.sendFeedback,
	'usage.get': ops.getUsage,
};

export class SignSpeak implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Sign-Speak',
		name: 'signSpeak',
		icon: 'file:signspeak.svg',
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description:
			'Translate sign language (ASL) video to English text, or English text to a signing avatar video, with Sign-Speak',
		defaults: { name: 'Sign-Speak' },
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'signSpeakApi', required: true }],
		properties: description,
	};

	methods = {
		loadOptions: {
			async getAvatars(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
				const res = await signSpeakRequest<
					ListResponse<{ id: string; name?: string; custom?: boolean }>
				>(this, { method: 'GET', path: '/avatars' });
				return (res.body?.data ?? []).map((a) => ({
					name: a.name ? `${a.name} (${a.id})` : a.id,
					value: a.id,
					description: a.custom
						? 'Custom avatar'
						: a.id.startsWith('v2-')
							? 'Supports solid and transparent backgrounds'
							: 'Original background only',
				}));
			},
		},
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];

		for (let i = 0; i < items.length; i++) {
			try {
				const resource = this.getNodeParameter('resource', i) as string;
				const operation = this.getNodeParameter('operation', i) as string;
				const handler = HANDLERS[`${resource}.${operation}`];
				if (!handler) {
					throw new NodeOperationError(
						this.getNode(),
						`Unsupported operation "${operation}" for resource "${resource}"`,
						{ itemIndex: i },
					);
				}
				returnData.push(...(await handler(this, i)));
			} catch (error) {
				const nodeError = toNodeError(this.getNode(), error, i);
				if (this.continueOnFail()) {
					const json: IDataObject = { error: nodeError.message };
					const desc = (nodeError as { description?: string | null }).description;
					if (desc) json.description = desc;
					if (error instanceof SignSpeakApiError) {
						const { raw: _raw, ...info } = error.info;
						json.signSpeak = info as unknown as IDataObject;
					}
					returnData.push({ json, error: nodeError as NodeOperationError, pairedItem: { item: i } });
					continue;
				}
				throw nodeError;
			}
		}

		return [returnData];
	}
}
