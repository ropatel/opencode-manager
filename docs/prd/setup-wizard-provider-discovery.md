# PRD: Setup Wizard & Provider Discovery

## Problem Statement

Users currently have to manually configure LLM providers and their models, which is tedious and error-prone, especially when dealing with local services like Ollama or LM Studio that might be running on different ports. This creates a high barrier to entry for new users.

## Solution

A mandatory, step-by-step wizard that runs on first launch to configure LLM providers (local and remote) for OpenCodeManager. The wizard will automatically scan for local services via common ports and allow users to easily add credentials, ensuring the app is ready for use immediately after the first launch.

## User Stories

1. As a new user, I want a step-by-step wizard on first launch, so that I am guided through the initial configuration without confusion.
2. As a user with local services, I want the app to automatically find Ollama or LM Studio, so that I don't have to manually enter URLs and ports.
3. As a user connecting to remote providers, I want to easily input API keys during the wizard, so that my connection is fully authenticated immediately.
4. As a user adding a provider, I want all available models for that provider to be imported automatically, so that I don't have a manual task of adding each model name.
5. As a user, I want to see immediate feedback when entering a URL or key, so that I can correct errors before finishing the wizard.
6. As a user, I want to be able to finish the wizard even if some providers are temporarily offline, so that I can use the app and troubleshoot later.

## Implementation Decisions

- **Wizard Flow:** A multi-step blocking UI: Scan -> Configure -> Summary & Finish.
- **Discovery:** Background scanning of common ports (e.g., 11434 for Ollama) to detect services.
- **Model Fetching:** Integration with provider APIs (e.g., `/api/tags` for Ollama) to fetch model lists immediately after a provider is validated.
- **Storage:** A centralized configuration file acting as the single source of truth for all providers, models, and credentials.
- **Validation:** Implementation of lightweight network requests (HEAD or GET) to verify connectivity and key validity during the configuration step.

## Testing Decisions

- **Integration Tests:** Test the provider discovery mechanism by mocking local servers on specific ports.
- **Unit Tests:** Test the model fetching logic for different provider API responses.
- **End-to-end (E2E) Tests:** Simulate the wizard flow from first launch to completion with both successful and failed connectivity scenarios.

## Out of Scope

- Support for non-LLM providers during this initial phase.
- Manual model management/editing within the wizard itself (this will be a separate feature).

## Further Notes

The discovery mechanism should be designed to be extensible so that new common ports for emerging local LLM runners can be added easily in the future.
