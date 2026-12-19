import type { INodeProperties } from 'n8n-workflow';

const translation = { resource: ['signTranslation'] };
const generation = { resource: ['signGeneration'] };
const file = { resource: ['file'] };

export const SLR_MODELS = ['iris.5.glimpse', 'iris.5.glance', 'iris.5.view', 'iris.5.gaze'];

export const description: INodeProperties[] = [
	{
		displayName: 'Resource',
		name: 'resource',
		type: 'options',
		noDataExpression: true,
		default: 'signTranslation',
		options: [
			{
				name: 'Feedback',
				value: 'feedback',
				description: 'Rate or correct a translated segment',
			},
			{
				name: 'File',
				value: 'file',
				description: 'Upload, inspect or delete media stored with Sign-Speak',
			},
			{
				name: 'Sign Generation',
				value: 'signGeneration',
				description: 'Turn English text into a video of a signing avatar',
			},
			{
				name: 'Sign Translation',
				value: 'signTranslation',
				description: 'Turn a sign language (ASL) video into English text',
			},
			{
				name: 'Usage',
				value: 'usage',
				description: 'Billed seconds and the remaining quota',
			},
		],
	},

	// ---- Operations -------------------------------------------------------
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: translation },
		default: 'translate',
		options: [
			{
				name: 'Cancel',
				value: 'cancel',
				description: 'Cancel a queued or running translation',
				action: 'Cancel a sign translation',
			},
			{
				name: 'Get',
				value: 'get',
				description: 'Fetch a translation and its current status',
				action: 'Get a sign translation',
			},
			{
				name: 'List',
				value: 'list',
				description: 'List the translations this API key created, newest first',
				action: 'List sign translations',
			},
			{
				name: 'Translate',
				value: 'translate',
				description: 'Translate a sign language video to English text',
				action: 'Translate a sign language video to text',
			},
		],
	},
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: generation },
		default: 'generate',
		options: [
			{
				name: 'Generate',
				value: 'generate',
				description: 'Turn text into a video of a signing avatar',
				action: 'Generate a signing avatar video',
			},
			{
				name: 'Get',
				value: 'get',
				description: 'Fetch a generation and, optionally, its video',
				action: 'Get a sign generation',
			},
		],
	},
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: file },
		default: 'upload',
		options: [
			{ name: 'Delete', value: 'delete', description: 'Delete an uploaded file', action: 'Delete a file' },
			{ name: 'Get', value: 'get', description: 'Fetch a file and its status', action: 'Get a file' },
			{
				name: 'Upload',
				value: 'upload',
				description: 'Upload video for later translation',
				action: 'Upload a file',
			},
		],
	},
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['feedback'] } },
		default: 'send',
		options: [
			{
				name: 'Send',
				value: 'send',
				description: 'Rate a translated segment as good or bad, optionally with a correction',
				action: 'Rate or correct a segment',
			},
		],
	},
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['usage'] } },
		default: 'get',
		options: [
			{
				name: 'Get',
				value: 'get',
				description: 'Billed seconds per time bucket, plus the rolling 30-day quota',
				action: 'Get usage and quota',
			},
		],
	},

	// ---- Sign Translation: Translate --------------------------------------
	{
		displayName: 'Input',
		name: 'inputSource',
		type: 'options',
		default: 'binary',
		displayOptions: { show: { ...translation, operation: ['translate'] } },
		options: [
			{
				name: 'Binary File',
				value: 'binary',
				description: 'A video in this item, for example from a form, email or webhook. Uploaded through /files.',
			},
			{
				name: 'Public URL',
				value: 'url',
				description: 'An https link Sign-Speak downloads itself. It must not redirect.',
			},
			{
				name: 'Uploaded File ID',
				value: 'fileId',
				description: 'A file already uploaded with File > Upload',
			},
		],
	},
	{
		displayName: 'Input Binary Field',
		name: 'binaryPropertyName',
		type: 'string',
		default: 'data',
		required: true,
		displayOptions: { show: { ...translation, operation: ['translate'], inputSource: ['binary'] } },
		description: 'Name of the binary field that holds the video',
	},
	{
		displayName: 'Video URL',
		name: 'videoUrl',
		type: 'string',
		default: '',
		required: true,
		placeholder: 'https://example.com/question.mp4',
		displayOptions: { show: { ...translation, operation: ['translate'], inputSource: ['url'] } },
		description:
			'Direct https link to the video (port 443, publicly reachable). Share links from Dropbox or Google Drive usually redirect and will fail.',
	},
	{
		displayName: 'File ID',
		name: 'fileId',
		type: 'string',
		default: '',
		required: true,
		placeholder: 'file_abc123',
		displayOptions: { show: { ...translation, operation: ['translate'], inputSource: ['fileId'] } },
		description: 'ID of a file uploaded with this same API key',
	},
	{
		displayName: 'Model',
		name: 'model',
		type: 'options',
		default: 'iris.5.glance',
		displayOptions: { show: { ...translation, operation: ['translate'] } },
		options: [
			{
				name: 'Gaze',
				value: 'iris.5.gaze',
				description: 'Largest and slowest. About 157 s for a 10-minute video. $0.30 a minute.',
			},
			{
				name: 'Glance (Default)',
				value: 'iris.5.glance',
				description: 'Balanced. About 109 s for a 10-minute video. $0.125 a minute.',
			},
			{
				name: 'Glimpse',
				value: 'iris.5.glimpse',
				description: 'Smallest and fastest. About 82 s for a 10-minute video.',
			},
			{
				name: 'View',
				value: 'iris.5.view',
				description: 'Larger than Glance. About 134 s for a 10-minute video. $0.20 a minute.',
			},
		],
		description: 'Recognition model. Billed per second of input video.',
	},
	{
		displayName: 'Hint',
		name: 'hint',
		type: 'string',
		default: '',
		placeholder: "A customer's question to an online shop about an order, delivery or a product",
		displayOptions: { show: { ...translation, operation: ['translate'] } },
		description:
			'Optional context: the topic, or names and product words likely to be fingerspelled. Helps the model pick the right English.',
	},
	{
		displayName: 'Response Format',
		name: 'responseFormat',
		type: 'options',
		default: 'json',
		displayOptions: { show: { ...translation, operation: ['translate'] } },
		options: [
			{ name: 'Text Only', value: 'json', description: 'English text and timed segments' },
			{ name: 'Text and SRT Captions', value: 'srt', description: 'Also produce an SRT caption file' },
			{ name: 'Text and WebVTT Captions', value: 'vtt', description: 'Also produce a WebVTT caption file' },
		],
	},
	{
		displayName: 'Wait for Completion',
		name: 'waitForCompletion',
		type: 'boolean',
		default: true,
		displayOptions: { show: { ...translation, operation: ['translate'] } },
		description:
			'Whether to wait until the translation finishes and output the English text. Turn off to output the queued job at once and fetch it later with Get or the Sign-Speak Trigger.',
	},
	{
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		displayOptions: { show: { ...translation, operation: ['translate'] } },
		options: [
			{
				displayName: 'Captions Binary Field',
				name: 'captionsBinaryProperty',
				type: 'string',
				default: 'captions',
				description: 'Binary field to put the SRT or WebVTT file in, when a caption format is chosen',
			},
			{
				displayName: 'Delete Uploaded Video When Done',
				name: 'deleteUploadedFile',
				type: 'boolean',
				default: true,
				displayOptions: { show: { '/inputSource': ['binary'] } },
				description:
					"Whether to delete the copy this node uploaded to Sign-Speak's /files once the translation has finished. Does not change what Sign-Speak's terms allow it to keep.",
			},
			{
				displayName: 'Fail on Failed Translation',
				name: 'failOnJobFailure',
				type: 'boolean',
				default: true,
				description:
					'Whether a translation that ends as failed or canceled stops the workflow. Turn off to output it and branch on its status instead.',
			},
			{
				displayName: 'File Ready Timeout (Seconds)',
				name: 'fileReadyTimeoutSeconds',
				type: 'number',
				default: 120,
				typeOptions: { minValue: 5 },
				displayOptions: { show: { '/inputSource': ['binary'] } },
				description: 'How long to wait for Sign-Speak to finish checking the uploaded video',
			},
			{
				displayName: 'Idempotency Key',
				name: 'idempotencyKey',
				type: 'string',
				default: '',
				description:
					'Leave empty to derive one from the execution, node, item and request, so retries never start or bill a second job. Set your own only if you need a key that holds across executions.',
			},
			{
				displayName: 'Metadata (JSON)',
				name: 'metadata',
				type: 'json',
				default: '{}',
				description: 'Your own key-value data, stored with the job and returned on it. At most 2 KB.',
			},
			{
				displayName: 'Reuse Earlier Job on Retry',
				name: 'reuseEarlierJob',
				type: 'boolean',
				default: true,
				displayOptions: { show: { '/inputSource': ['binary'] } },
				description:
					'Whether to reuse the translation an earlier try of this item already started when n8n retries it, rather than uploading and paying again. Costs one list request per item.',
			},
			{
				displayName: 'Timeout (Seconds)',
				name: 'timeoutSeconds',
				type: 'number',
				default: 300,
				typeOptions: { minValue: 5 },
				description:
					'How long to wait for the translation. On timeout the node outputs the unfinished job with requestInfo.timedOut set, so you can fetch it later.',
			},
		],
	},

	// ---- Sign Translation: Get / Cancel ------------------------------------
	{
		displayName: 'Translation ID',
		name: 'translationId',
		type: 'string',
		default: '',
		required: true,
		placeholder: 'slrtx_abc123',
		displayOptions: { show: { ...translation, operation: ['get', 'cancel'] } },
	},
	{
		displayName: 'Download Captions',
		name: 'downloadCaptions',
		type: 'boolean',
		default: false,
		displayOptions: { show: { ...translation, operation: ['get'] } },
		description: 'Whether to download the SRT or WebVTT file, if the translation has one, into a binary field',
	},
	{
		displayName: 'Captions Binary Field',
		name: 'captionsBinaryProperty',
		type: 'string',
		default: 'captions',
		displayOptions: { show: { ...translation, operation: ['get'], downloadCaptions: [true] } },
	},

	// ---- Sign Translation: List --------------------------------------------
	{
		displayName: 'Return All',
		name: 'returnAll',
		type: 'boolean',
		default: false,
		displayOptions: { show: { ...translation, operation: ['list'] } },
		description: 'Whether to return all results or only up to a given limit',
	},
	{
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		default: 50,
		typeOptions: { minValue: 1 },
		displayOptions: { show: { ...translation, operation: ['list'], returnAll: [false] } },
		description: 'Max number of results to return',
	},
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: { show: { ...translation, operation: ['list'] } },
		options: [
			{
				displayName: 'Status',
				name: 'status',
				type: 'options',
				default: 'completed',
				options: [
					{ name: 'Canceled', value: 'canceled' },
					{ name: 'Completed', value: 'completed' },
					{ name: 'Failed', value: 'failed' },
					{ name: 'In Progress', value: 'in_progress' },
					{ name: 'Queued', value: 'queued' },
				],
			},
		],
	},

	// ---- Sign Generation: Generate -----------------------------------------
	{
		displayName: 'Text',
		name: 'text',
		type: 'string',
		default: '',
		required: true,
		typeOptions: { rows: 4 },
		placeholder: 'Thanks for your question. Your order shipped today.',
		displayOptions: { show: { ...generation, operation: ['generate'] } },
		description: 'English text to sign, up to 10,000 characters',
	},
	{
		displayName: 'Avatar Name or ID',
		name: 'avatar',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getAvatars' },
		default: 'default-female',
		displayOptions: { show: { ...generation, operation: ['generate'] } },
		description:
			'Who signs. Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
	},
	{
		displayName: 'Background',
		name: 'background',
		type: 'options',
		default: 'original',
		displayOptions: { show: { ...generation, operation: ['generate'] } },
		options: [
			{ name: 'Original', value: 'original', description: "The avatar's own backdrop" },
			{ name: 'Solid Colour', value: 'solid', description: 'Needs a v2 avatar' },
			{
				name: 'Transparent',
				value: 'transparent',
				description: 'Needs a v2 avatar. Output is a ProRes 4444 .mov with alpha, not MP4.',
			},
		],
	},
	{
		displayName: 'Background Colour',
		name: 'backgroundColor',
		type: 'color',
		default: '#FFFFFF',
		displayOptions: { show: { ...generation, operation: ['generate'], background: ['solid'] } },
	},
	{
		displayName: 'Wait for Completion',
		name: 'waitForCompletion',
		type: 'boolean',
		default: true,
		displayOptions: { show: { ...generation, operation: ['generate'] } },
		description: 'Whether to wait until the video is ready',
	},
	{
		displayName: 'Download Video',
		name: 'downloadVideo',
		type: 'boolean',
		default: true,
		displayOptions: {
			show: { ...generation, operation: ['generate'], waitForCompletion: [true] },
		},
		description: 'Whether to download the finished video into a binary field',
	},
	{
		displayName: 'Download Video',
		name: 'downloadVideo',
		type: 'boolean',
		default: false,
		displayOptions: { show: { ...generation, operation: ['get'] } },
		description: 'Whether to download the video, if it is ready, into a binary field',
	},
	{
		displayName: 'Output Binary Field',
		name: 'outputBinaryProperty',
		type: 'string',
		default: 'data',
		displayOptions: { show: { ...generation, downloadVideo: [true] } },
		description: 'Binary field to put the video in',
	},
	{
		displayName: 'Options',
		name: 'generationOptions',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		displayOptions: { show: { ...generation, operation: ['generate'] } },
		options: [
			{
				displayName: 'Idempotency Key',
				name: 'idempotencyKey',
				type: 'string',
				default: '',
				description:
					'Leave empty to derive one from the execution, node, item and request, so retries never start or bill a second job',
			},
			{
				displayName: 'Metadata (JSON)',
				name: 'metadata',
				type: 'json',
				default: '{}',
				description: 'Your own key-value data, stored with the job. At most 2 KB.',
			},
			{
				displayName: 'Model',
				name: 'model',
				type: 'string',
				default: 'slg.3.md',
				description: 'Sign generation model alias from GET /models',
			},
			{
				displayName: 'Timeout (Seconds)',
				name: 'timeoutSeconds',
				type: 'number',
				default: 300,
				typeOptions: { minValue: 5 },
				description: 'How long to wait for the video',
			},
		],
	},
	{
		displayName: 'Generation ID',
		name: 'generationId',
		type: 'string',
		default: '',
		required: true,
		placeholder: 'slggen_abc123',
		displayOptions: { show: { ...generation, operation: ['get'] } },
	},

	// ---- File ---------------------------------------------------------------
	{
		displayName: 'Input Binary Field',
		name: 'binaryPropertyName',
		type: 'string',
		default: 'data',
		required: true,
		displayOptions: { show: { ...file, operation: ['upload'] } },
		description: 'Name of the binary field that holds the video',
	},
	{
		displayName: 'Wait for File to Be Ready',
		name: 'waitUntilReady',
		type: 'boolean',
		default: true,
		displayOptions: { show: { ...file, operation: ['upload'] } },
		description:
			'Whether to wait until Sign-Speak has checked the file. A file that is still processing cannot be translated yet.',
	},
	{
		displayName: 'Timeout (Seconds)',
		name: 'fileReadyTimeoutSeconds',
		type: 'number',
		default: 120,
		typeOptions: { minValue: 5 },
		displayOptions: { show: { ...file, operation: ['upload'], waitUntilReady: [true] } },
	},
	{
		displayName: 'File ID',
		name: 'fileId',
		type: 'string',
		default: '',
		required: true,
		placeholder: 'file_abc123',
		displayOptions: { show: { ...file, operation: ['get', 'delete'] } },
	},

	// ---- Feedback -----------------------------------------------------------
	{
		displayName: 'Segment ID',
		name: 'segmentId',
		type: 'string',
		default: '',
		required: true,
		placeholder: 'seg_abc123',
		displayOptions: { show: { resource: ['feedback'] } },
		description: "A segment's ID from a translation's segments list",
	},
	{
		displayName: 'Rating',
		name: 'rating',
		type: 'options',
		default: 'good',
		displayOptions: { show: { resource: ['feedback'] } },
		options: [
			{ name: 'Bad', value: 'bad' },
			{ name: 'Good', value: 'good' },
		],
	},
	{
		displayName: 'Additional Fields',
		name: 'feedbackFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: { show: { resource: ['feedback'] } },
		options: [
			{
				displayName: 'Comment',
				name: 'comment',
				type: 'string',
				default: '',
				description: 'Free text, up to 2,000 characters, e.g. "the signer was off camera"',
			},
			{
				displayName: 'Correction',
				name: 'correction',
				type: 'string',
				default: '',
				description:
					'What the segment should have said, for example the English the signer approved before sending',
			},
		],
	},

	// ---- Usage --------------------------------------------------------------
	{
		displayName: 'Start Time',
		name: 'startTime',
		type: 'dateTime',
		default: '',
		displayOptions: { show: { resource: ['usage'] } },
		description: 'Start of the period, inclusive. Defaults to 30 days ago when empty.',
	},
	{
		displayName: 'Options',
		name: 'usageOptions',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		displayOptions: { show: { resource: ['usage'] } },
		options: [
			{
				displayName: 'Bucket',
				name: 'bucket',
				type: 'options',
				default: 'day',
				options: [
					{ name: 'Day', value: 'day' },
					{ name: 'Hour', value: 'hour' },
				],
			},
			{
				displayName: 'End Time',
				name: 'endTime',
				type: 'dateTime',
				default: '',
				description: 'End of the period, exclusive. Defaults to now.',
			},
			{
				displayName: 'Group By',
				name: 'groupBy',
				type: 'multiOptions',
				default: [],
				options: [
					{ name: 'API Key', value: 'api_key' },
					{ name: 'Modality', value: 'modality' },
					{ name: 'Model', value: 'model' },
				],
			},
		],
	},
];
