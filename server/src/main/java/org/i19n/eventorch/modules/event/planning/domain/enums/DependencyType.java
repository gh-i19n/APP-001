package org.i19n.eventorch.modules.event.planning.domain.enums;

/**
 * Describes the nature of a dependency edge between two services.
 * FS = Finish-to-Start, SS = Start-to-Start, FF = Finish-to-Finish, SF = Start-to-Finish.
 */
public enum DependencyType {

    FS,
    SS,
    FF,
    SF
}
