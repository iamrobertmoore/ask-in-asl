import type {
	IAuthenticateGeneric,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class SignSpeakApi implements ICredentialType {
	name = 'signSpeakApi';

	displayName = 'Sign-Speak API';

	icon = 'file:signspeak.svg' as const;

	documentationUrl = 'https://docs.sign-speak.com/authentication';

	properties: INodeProperties[] = [
		{
			displayName:
				'Create a <b>secret</b> key (starts with <code>s8k_sk_</code>) in the <a href="https://client.sign-speak.com" target="_blank">Sign-Speak portal</a>. Each key only sees the files and jobs it created, so use the same key here as the app that sends the videos if you want the trigger to see them.',
			name: 'notice',
			type: 'notice',
			default: '',
		},
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			required: true,
			placeholder: 's8k_sk_...',
			description: 'Sign-Speak secret key. Publishable keys (s8k_pk_) cannot read usage.',
		},
		{
			displayName: 'Base URL',
			name: 'baseUrl',
			type: 'string',
			default: 'https://api.sign-speak.com/v1',
			description: 'Change only if Sign-Speak gives you a different endpoint',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.apiKey}}',
			},
		},
	};

	/** GET /models is free, needs a valid key and returns 401 otherwise. */
	test: ICredentialTestRequest = {
		request: {
			baseURL: '={{$credentials.baseUrl}}',
			url: '/models',
		},
	};
}
